package org.transitclock.api.admin;

import java.io.IOException;
import javax.servlet.Filter;
import javax.servlet.FilterChain;
import javax.servlet.FilterConfig;
import javax.servlet.ServletException;
import javax.servlet.ServletRequest;
import javax.servlet.ServletResponse;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

public class AdminSessionFilter implements Filter {
	public static final String ADMIN_USER = "admin.user";
	public static final String PENDING_USER = "admin.pending";

	@Override
	public void init(FilterConfig filterConfig) {
	}

	@Override
	public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
			throws IOException, ServletException {
		HttpServletRequest http = (HttpServletRequest) request;
		String path = http.getRequestURI();
		if ("OPTIONS".equalsIgnoreCase(http.getMethod())
				|| path.endsWith("/admin/login")
				|| path.endsWith("/admin/login/totp")
				|| path.contains("/command/gtfs-rt/")
				|| path.contains("/command/siri/")) {
			chain.doFilter(request, response);
			return;
		}
		HttpSession session = http.getSession(false);
		if (session == null || session.getAttribute(ADMIN_USER) == null) {
			((HttpServletResponse) response).sendError(HttpServletResponse.SC_UNAUTHORIZED);
			return;
		}
		chain.doFilter(request, response);
	}

	@Override
	public void destroy() {
	}
}
