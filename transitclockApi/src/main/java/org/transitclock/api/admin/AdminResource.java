package org.transitclock.api.admin;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpSession;
import javax.ws.rs.Consumes;
import javax.ws.rs.DELETE;
import javax.ws.rs.GET;
import javax.ws.rs.POST;
import javax.ws.rs.Path;
import javax.ws.rs.PathParam;
import javax.ws.rs.Produces;
import javax.ws.rs.core.Context;
import javax.ws.rs.core.MediaType;
import javax.ws.rs.core.Response;
import org.json.JSONArray;
import org.json.JSONObject;
import org.transitclock.db.webstructs.AdminAuth;
import org.transitclock.db.webstructs.ApiKey;
import org.transitclock.db.webstructs.ApiKeyManager;
import org.transitclock.db.webstructs.WebUser;

@Path("/admin")
public class AdminResource {
	private static final Map<String, FailureWindow> FAILURES = new ConcurrentHashMap<String, FailureWindow>();

	@POST
	@Path("/login")
	@Consumes(MediaType.APPLICATION_JSON)
	@Produces(MediaType.APPLICATION_JSON)
	public Response login(String body, @Context HttpServletRequest request) {
		JSONObject json = new JSONObject(body == null ? "{}" : body);
		String username = json.optString("username", "");
		String password = json.optString("password", "");
		if (blocked(username)) {
			return Response.status(429).entity(error("Too many attempts")).build();
		}
		WebUser user = AdminAuth.find(username);
		if (!AdminAuth.passwordMatches(user, password)) {
			recordFailure(username);
			return Response.status(Response.Status.UNAUTHORIZED).entity(error("Invalid username or password")).build();
		}
		clearFailures(username);
		request.getSession(true);
		request.changeSessionId();
		HttpSession session = request.getSession(true);
		JSONObject result = new JSONObject();
		result.put("username", user.getUsername());
		if (user.isTotpEnabled()) {
			session.setAttribute(AdminSessionFilter.PENDING_USER, user.getUsername());
			session.removeAttribute(AdminSessionFilter.ADMIN_USER);
			result.put("status", "mfa_required");
		} else {
			session.setAttribute(AdminSessionFilter.ADMIN_USER, user.getUsername());
			session.removeAttribute(AdminSessionFilter.PENDING_USER);
			result.put("status", "enrollment_required");
		}
		return Response.ok(result.toString()).build();
	}

	@POST
	@Path("/login/totp")
	@Consumes(MediaType.APPLICATION_JSON)
	@Produces(MediaType.APPLICATION_JSON)
	public Response totp(String body, @Context HttpServletRequest request) {
		HttpSession session = request.getSession(false);
		if (session == null || session.getAttribute(AdminSessionFilter.PENDING_USER) == null) {
			return Response.status(Response.Status.UNAUTHORIZED).entity(error("Password login is required first")).build();
		}
		String username = (String) session.getAttribute(AdminSessionFilter.PENDING_USER);
		if (blocked(username)) {
			return Response.status(429).entity(error("Too many attempts")).build();
		}
		String code = new JSONObject(body == null ? "{}" : body).optString("code", "");
		WebUser user = AdminAuth.find(username);
		if (!AdminAuth.secondFactorMatches(user, code)) {
			recordFailure(username);
			return Response.status(Response.Status.UNAUTHORIZED).entity(error("Invalid code")).build();
		}
		clearFailures(username);
		request.changeSessionId();
		session = request.getSession(true);
		session.setAttribute(AdminSessionFilter.ADMIN_USER, username);
		session.removeAttribute(AdminSessionFilter.PENDING_USER);
		return Response.ok(new JSONObject().put("status", "ok").put("username", username).toString()).build();
	}

	@POST
	@Path("/logout")
	public Response logout(@Context HttpServletRequest request) {
		HttpSession session = request.getSession(false);
		if (session != null) {
			session.invalidate();
		}
		return Response.noContent().build();
	}

	@GET
	@Path("/session")
	@Produces(MediaType.APPLICATION_JSON)
	public Response session(@Context HttpServletRequest request) {
		String username = currentUser(request);
		WebUser user = AdminAuth.find(username);
		return Response.ok(new JSONObject()
				.put("username", username)
				.put("totpEnabled", user != null && user.isTotpEnabled())
				.toString()).build();
	}

	@POST
	@Path("/totp/enroll")
	@Produces(MediaType.APPLICATION_JSON)
	public Response enroll(@Context HttpServletRequest request) {
		String username = currentUser(request);
		WebUser user = AdminAuth.find(username);
		if (user.isTotpEnabled()) {
			return Response.status(Response.Status.CONFLICT).entity(error("Authenticator is already enrolled")).build();
		}
		String secret = AdminAuth.beginEnrollment(username);
		return Response.ok(new JSONObject()
				.put("secret", secret)
				.put("otpauth", AdminAuth.otpAuthUri(username, secret))
				.toString()).build();
	}

	@POST
	@Path("/totp/confirm")
	@Consumes(MediaType.APPLICATION_JSON)
	@Produces(MediaType.APPLICATION_JSON)
	public Response confirm(String body, @Context HttpServletRequest request) {
		String username = currentUser(request);
		String code = new JSONObject(body == null ? "{}" : body).optString("code", "");
		List<String> recovery = AdminAuth.confirmEnrollment(username, code);
		if (recovery == null) {
			return Response.status(Response.Status.UNAUTHORIZED).entity(error("Invalid code")).build();
		}
		return Response.ok(new JSONObject().put("recoveryCodes", new JSONArray(recovery)).toString()).build();
	}

	@GET
	@Path("/tokens")
	@Produces(MediaType.APPLICATION_JSON)
	public Response tokens(@Context HttpServletRequest request) {
		Response denied = requireTotp(request);
		if (denied != null) {
			return denied;
		}
		JSONArray array = new JSONArray();
		for (ApiKey key : ApiKeyManager.getInstance().getApiKeys()) {
			array.put(new JSONObject()
					.put("applicationName", key.getApplicationName())
					.put("applicationUrl", key.getApplicationUrl())
					.put("email", key.getEmail())
					.put("description", key.getDescription())
					.put("keyPrefix", prefix(key.getKey())));
		}
		return Response.ok(array.toString()).build();
	}

	@POST
	@Path("/tokens")
	@Consumes(MediaType.APPLICATION_JSON)
	@Produces(MediaType.APPLICATION_JSON)
	public Response createToken(String body, @Context HttpServletRequest request) {
		Response denied = requireTotp(request);
		if (denied != null) {
			return denied;
		}
		JSONObject json = new JSONObject(body == null ? "{}" : body);
		String name = json.optString("applicationName", "").trim();
		if (name.isEmpty()) {
			return Response.status(Response.Status.BAD_REQUEST).entity(error("applicationName is required")).build();
		}
		try {
			ApiKey created = ApiKeyManager.getInstance().generateApiKey(
					name,
					json.optString("applicationUrl", ""),
					json.optString("email", ""),
					json.optString("phone", ""),
					json.optString("description", ""));
			return Response.status(Response.Status.CREATED).entity(new JSONObject()
					.put("applicationName", created.getApplicationName())
					.put("key", created.getKey())
					.toString()).build();
		} catch (IllegalArgumentException e) {
			return Response.status(Response.Status.CONFLICT).entity(error(e.getMessage())).build();
		}
	}

	@DELETE
	@Path("/tokens/{applicationName}")
	public Response deleteToken(@PathParam("applicationName") String applicationName,
			@Context HttpServletRequest request) {
		Response denied = requireTotp(request);
		if (denied != null) {
			return denied;
		}
		ApiKey match = null;
		for (ApiKey key : ApiKeyManager.getInstance().getApiKeys()) {
			if (key.getApplicationName().equals(applicationName)) {
				match = key;
			}
		}
		if (match == null) {
			return Response.status(Response.Status.NOT_FOUND).build();
		}
		ApiKeyManager.getInstance().deleteKey(match.getKey());
		return Response.noContent().build();
	}

	private static Response requireTotp(HttpServletRequest request) {
		WebUser user = AdminAuth.find(currentUser(request));
		if (user == null || !user.isTotpEnabled()) {
			return Response.status(Response.Status.FORBIDDEN)
					.entity(error("Enroll an authenticator before managing tokens"))
					.type(MediaType.APPLICATION_JSON)
					.build();
		}
		return null;
	}

	private static String currentUser(HttpServletRequest request) {
		return (String) request.getSession(false).getAttribute(AdminSessionFilter.ADMIN_USER);
	}

	private static String prefix(String key) {
		if (key == null || key.length() < 8) {
			return "";
		}
		return key.substring(0, 8);
	}

	private static String error(String message) {
		return new JSONObject().put("error", message).toString();
	}

	private static boolean blocked(String username) {
		FailureWindow window = FAILURES.get(username);
		return window != null && window.blocked();
	}

	private static void recordFailure(String username) {
		FAILURES.computeIfAbsent(username, new java.util.function.Function<String, FailureWindow>() {
			@Override
			public FailureWindow apply(String key) {
				return new FailureWindow();
			}
		}).add();
	}

	private static void clearFailures(String username) {
		FAILURES.remove(username);
	}

	private static final class FailureWindow {
		private int count;
		private long start = System.currentTimeMillis();

		synchronized void add() {
			long now = System.currentTimeMillis();
			if (now - start > 600_000L) {
				count = 0;
				start = now;
			}
			count++;
		}

		synchronized boolean blocked() {
			return System.currentTimeMillis() - start < 600_000L && count >= 8;
		}
	}
}
