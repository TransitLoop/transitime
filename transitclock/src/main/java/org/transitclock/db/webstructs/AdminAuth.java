package org.transitclock.db.webstructs;

import at.favre.lib.crypto.bcrypt.BCrypt;
import com.warrenstrange.googleauth.GoogleAuthenticator;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.hibernate.LockMode;
import org.hibernate.Session;
import org.hibernate.Transaction;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.transitclock.configData.DbSetupConfig;
import org.transitclock.db.hibernate.HibernateUtils;

/**
 * Superuser password, TOTP, and recovery codes for the admin UI.
 * The password hash and the encrypted TOTP secret live in Postgres.
 * The encryption key and the bootstrap password come from the environment.
 */
public final class AdminAuth {
	public static final String ENV_ADMIN_USER = "TRANSITCLOCK_ADMIN_USER";
	public static final String ENV_ADMIN_PASSWORD = "TRANSITCLOCK_ADMIN_PASSWORD";
	public static final String ENV_TOTP_KEY = "TRANSITCLOCK_TOTP_KEY";

	private static final Logger logger = LoggerFactory.getLogger(AdminAuth.class);
	private static final SecureRandom RANDOM = new SecureRandom();
	private static final GoogleAuthenticator TOTP = new GoogleAuthenticator();
	private static final int GCM_TAG_BITS = 128;
	private static final int GCM_IV_BYTES = 12;

	private AdminAuth() {
	}

	public static void ensureReady() {
		Session session = open();
		try {
			session.doWork(new org.hibernate.jdbc.Work() {
				@Override
				public void execute(Connection connection) throws SQLException {
					boolean previous = connection.getAutoCommit();
					connection.setAutoCommit(true);
					try (Statement statement = connection.createStatement()) {
						statement.execute("CREATE TABLE IF NOT EXISTS WebUsers ("
								+ "username varchar(80) primary key,"
								+ "passwordHash varchar(120) not null,"
								+ "totpSecretEncrypted varchar(255),"
								+ "pendingTotpSecretEncrypted varchar(255),"
								+ "totpEnabled boolean not null)");
						statement.execute("CREATE TABLE IF NOT EXISTS WebUserRecoveryCodes ("
								+ "id bigint primary key,"
								+ "username varchar(80) not null,"
								+ "codeHash varchar(120) not null)");
						statement.execute(
								"ALTER TABLE ApiKeys ALTER COLUMN applicationKey TYPE varchar(80)");
					} finally {
						connection.setAutoCommit(previous);
					}
				}
			});
			Transaction transaction = session.beginTransaction();
			bootstrapAdmin(session);
			transaction.commit();
		} catch (RuntimeException e) {
			logger.error("Admin auth schema was not prepared", e);
		} finally {
			session.close();
		}
	}

	public static WebUser find(String username) {
		Session session = open();
		try {
			return (WebUser) session.get(WebUser.class, username);
		} finally {
			session.close();
		}
	}

	public static boolean passwordMatches(WebUser user, String password) {
		if (user == null || password == null || user.getPasswordHash() == null) {
			return false;
		}
		return BCrypt.verifyer().verify(password.toCharArray(), user.getPasswordHash().toCharArray()).verified;
	}

	public static String beginEnrollment(String username) {
		Session session = open();
		try {
			Transaction transaction = session.beginTransaction();
			WebUser user = (WebUser) session.get(WebUser.class, username, LockMode.PESSIMISTIC_WRITE);
			String existing = decrypt(user.getPendingTotpSecretEncrypted());
			if (existing != null && !existing.isEmpty()) {
				transaction.commit();
				return existing;
			}
			String secret = TOTP.createCredentials().getKey();
			user.setPendingTotpSecretEncrypted(encrypt(secret));
			session.update(user);
			transaction.commit();
			return secret;
		} finally {
			session.close();
		}
	}

	public static List<String> confirmEnrollment(String username, String code) {
		Session session = open();
		try {
			WebUser user = (WebUser) session.get(WebUser.class, username);
			String secret = decrypt(user.getPendingTotpSecretEncrypted());
			if (!totpMatches(secret, code)) {
				return null;
			}
			Transaction transaction = session.beginTransaction();
			user.setTotpSecretEncrypted(user.getPendingTotpSecretEncrypted());
			user.setPendingTotpSecretEncrypted(null);
			user.setTotpEnabled(true);
			session.update(user);
			session.createQuery("delete from WebUserRecoveryCode where username = :username")
					.setString("username", username)
					.executeUpdate();
			List<String> codes = new ArrayList<String>();
			for (int i = 0; i < 8; i++) {
				byte[] raw = new byte[5];
				RANDOM.nextBytes(raw);
				String recovery = HexFormat.of().formatHex(raw);
				codes.add(recovery);
				long id = RANDOM.nextLong() & Long.MAX_VALUE;
				session.save(new WebUserRecoveryCode(id, username, hash(recovery)));
			}
			transaction.commit();
			return codes;
		} finally {
			session.close();
		}
	}

	public static boolean secondFactorMatches(WebUser user, String code) {
		if (user == null || !user.isTotpEnabled() || code == null) {
			return false;
		}
		String trimmed = code.trim();
		if (totpMatches(decrypt(user.getTotpSecretEncrypted()), trimmed)) {
			return true;
		}
		return consumeRecoveryCode(user.getUsername(), trimmed);
	}

	public static String otpAuthUri(String username, String secret) {
		return "otpauth://totp/TransitClock:" + username + "?secret=" + secret
				+ "&issuer=TransitClock&digits=6&period=30";
	}

	private static boolean consumeRecoveryCode(String username, String code) {
		Session session = open();
		try {
			@SuppressWarnings("unchecked")
			List<WebUserRecoveryCode> rows = session
					.createQuery("from WebUserRecoveryCode where username = :username")
					.setString("username", username)
					.list();
			for (WebUserRecoveryCode row : rows) {
				if (BCrypt.verifyer().verify(code.toCharArray(), row.getCodeHash().toCharArray()).verified) {
					Transaction transaction = session.beginTransaction();
					session.delete(row);
					transaction.commit();
					return true;
				}
			}
			return false;
		} finally {
			session.close();
		}
	}

	private static boolean totpMatches(String secret, String code) {
		if (secret == null || code == null) {
			return false;
		}
		String trimmed = code.trim();
		if (!trimmed.matches("\\d{6}")) {
			return false;
		}
		try {
			return TOTP.authorize(secret, Integer.parseInt(trimmed));
		} catch (RuntimeException e) {
			return false;
		}
	}

	private static void bootstrapAdmin(Session session) {
		Long count = (Long) session.createQuery("select count(*) from WebUser").uniqueResult();
		if (count != null && count.longValue() > 0) {
			return;
		}
		String username = env(ENV_ADMIN_USER, "admin");
		String password = env(ENV_ADMIN_PASSWORD, null);
		if (password == null || password.isEmpty()) {
			logger.error("No admin user exists. Set {} before the first start.", ENV_ADMIN_PASSWORD);
			return;
		}
		if (env(ENV_TOTP_KEY, null) == null) {
			logger.error("Set {} so the authenticator secret can be encrypted.", ENV_TOTP_KEY);
			return;
		}
		WebUser user = new WebUser();
		user.setUsername(username);
		user.setPasswordHash(hash(password));
		user.setTotpEnabled(false);
		session.save(user);
		logger.info("Created the bootstrap admin user {}", username);
	}

	private static String hash(String value) {
		return BCrypt.withDefaults().hashToString(12, value.toCharArray());
	}

	private static String encrypt(String plain) {
		try {
			byte[] iv = new byte[GCM_IV_BYTES];
			RANDOM.nextBytes(iv);
			Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
			cipher.init(Cipher.ENCRYPT_MODE, key(), new GCMParameterSpec(GCM_TAG_BITS, iv));
			byte[] encrypted = cipher.doFinal(plain.getBytes(StandardCharsets.UTF_8));
			byte[] packed = new byte[iv.length + encrypted.length];
			System.arraycopy(iv, 0, packed, 0, iv.length);
			System.arraycopy(encrypted, 0, packed, iv.length, encrypted.length);
			return Base64.getEncoder().encodeToString(packed);
		} catch (Exception e) {
			throw new IllegalStateException("Could not encrypt the authenticator secret", e);
		}
	}

	private static String decrypt(String packed) {
		if (packed == null) {
			return null;
		}
		try {
			byte[] raw = Base64.getDecoder().decode(packed);
			byte[] iv = new byte[GCM_IV_BYTES];
			byte[] encrypted = new byte[raw.length - GCM_IV_BYTES];
			System.arraycopy(raw, 0, iv, 0, iv.length);
			System.arraycopy(raw, iv.length, encrypted, 0, encrypted.length);
			Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
			cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(GCM_TAG_BITS, iv));
			return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
		} catch (Exception e) {
			throw new IllegalStateException("Could not decrypt the authenticator secret", e);
		}
	}

	private static SecretKeySpec key() throws Exception {
		String configured = env(ENV_TOTP_KEY, null);
		if (configured == null || configured.isEmpty()) {
			throw new IllegalStateException(ENV_TOTP_KEY + " is not set");
		}
		byte[] digest = MessageDigest.getInstance("SHA-256").digest(configured.getBytes(StandardCharsets.UTF_8));
		return new SecretKeySpec(digest, "AES");
	}

	private static String env(String name, String fallback) {
		String value = System.getenv(name);
		if (value == null || value.isEmpty()) {
			value = System.getProperty(name);
		}
		return value == null || value.isEmpty() ? fallback : value;
	}

	private static Session open() {
		return HibernateUtils.getSession(DbSetupConfig.getDbName());
	}

}
