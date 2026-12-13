package org.transitclock.web;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import javax.servlet.Filter;
import javax.servlet.FilterChain;
import javax.servlet.FilterConfig;
import javax.servlet.ServletException;
import javax.servlet.ServletRequest;
import javax.servlet.ServletResponse;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

/**
 * Requires the same admin session as the API. GTFS-realtime and SIRI stay on the API
 * and are not served from this webapp.
 */
public class WebAdminGateFilter implements Filter {
	static final String SESSION_COOKIE = "TRANSITCLOCK_SESSION";

	@Override
	public void init(FilterConfig filterConfig) {
	}

	@Override
	public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
			throws IOException, ServletException {
		HttpServletRequest http = (HttpServletRequest) request;
		String cookie = http.getHeader("Cookie");
		if (cookie == null || !cookie.contains(SESSION_COOKIE) || !sessionIsValid(http, cookie)) {
			HttpServletResponse httpResponse = (HttpServletResponse) response;
			httpResponse.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
			httpResponse.setContentType("text/plain;charset=UTF-8");
			httpResponse.getWriter().write("Admin sign-in is required.");
			return;
		}
		chain.doFilter(request, response);
	}

	private boolean sessionIsValid(HttpServletRequest http, String cookie) {
		HttpURLConnection connection = null;
		try {
			// Ask this Tomcat, not the public host. Behind a proxy the request host
			// and port are the external site, which this process cannot call.
			URL url = new URL("http", "127.0.0.1", http.getLocalPort(), "/api/v1/admin/session");
			connection = (HttpURLConnection) url.openConnection();
			connection.setRequestMethod("GET");
			connection.setRequestProperty("Cookie", cookie);
			connection.setConnectTimeout(3000);
			connection.setReadTimeout(3000);
			connection.setInstanceFollowRedirects(false);
			return connection.getResponseCode() == HttpServletResponse.SC_OK;
		} catch (IOException e) {
			return false;
		} finally {
			if (connection != null) {
				connection.disconnect();
			}
		}
	}

	@Override
	public void destroy() {
	}
}
