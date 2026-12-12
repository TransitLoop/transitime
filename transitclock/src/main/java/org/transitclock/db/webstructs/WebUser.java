package org.transitclock.db.webstructs;

import java.io.Serializable;
import javax.persistence.Column;
import javax.persistence.Entity;
import javax.persistence.Id;
import javax.persistence.Table;

@Entity
@Table(name = "WebUsers")
public class WebUser implements Serializable {
	private static final long serialVersionUID = 1L;

	@Id
	@Column(length = 80)
	private String username;

	@Column(length = 120, nullable = false)
	private String passwordHash;

	@Column(length = 255)
	private String totpSecretEncrypted;

	@Column(length = 255)
	private String pendingTotpSecretEncrypted;

	@Column(nullable = false)
	private boolean totpEnabled;

	public WebUser() {
	}

	public String getUsername() {
		return username;
	}

	public void setUsername(String username) {
		this.username = username;
	}

	public String getPasswordHash() {
		return passwordHash;
	}

	public void setPasswordHash(String passwordHash) {
		this.passwordHash = passwordHash;
	}

	public String getTotpSecretEncrypted() {
		return totpSecretEncrypted;
	}

	public void setTotpSecretEncrypted(String totpSecretEncrypted) {
		this.totpSecretEncrypted = totpSecretEncrypted;
	}

	public String getPendingTotpSecretEncrypted() {
		return pendingTotpSecretEncrypted;
	}

	public void setPendingTotpSecretEncrypted(String pendingTotpSecretEncrypted) {
		this.pendingTotpSecretEncrypted = pendingTotpSecretEncrypted;
	}

	public boolean isTotpEnabled() {
		return totpEnabled;
	}

	public void setTotpEnabled(boolean totpEnabled) {
		this.totpEnabled = totpEnabled;
	}
}
