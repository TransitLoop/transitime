package org.transitclock.api.admin;

import javax.servlet.ServletContextEvent;
import javax.servlet.ServletContextListener;
import org.transitclock.db.webstructs.AdminAuth;

public class AdminBootstrapListener implements ServletContextListener {
	@Override
	public void contextInitialized(ServletContextEvent event) {
		AdminAuth.ensureReady();
	}

	@Override
	public void contextDestroyed(ServletContextEvent event) {
	}
}
