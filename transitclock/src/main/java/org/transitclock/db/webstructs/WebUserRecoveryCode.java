package org.transitclock.db.webstructs;

import java.io.Serializable;
import javax.persistence.Column;
import javax.persistence.Entity;
import javax.persistence.Id;
import javax.persistence.Table;

@Entity
@Table(name = "WebUserRecoveryCodes")
public class WebUserRecoveryCode implements Serializable {
	private static final long serialVersionUID = 1L;

	@Id
	private Long id;

	@Column(length = 80, nullable = false)
	private String username;

	@Column(length = 120, nullable = false)
	private String codeHash;

	public WebUserRecoveryCode() {
	}

	public WebUserRecoveryCode(Long id, String username, String codeHash) {
		this.id = id;
		this.username = username;
		this.codeHash = codeHash;
	}

	public Long getId() {
		return id;
	}

	public String getUsername() {
		return username;
	}

	public String getCodeHash() {
		return codeHash;
	}
}
