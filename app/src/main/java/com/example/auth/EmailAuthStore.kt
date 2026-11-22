package com.example.auth

import android.content.Context
import android.util.Base64
import android.util.Patterns
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import org.json.JSONObject

object EmailAuthStore {
  private const val PREFS_NAME = "fleet_crm_email_auth"
  private const val KEY_ACCOUNTS_JSON = "email_accounts_json"
  private const val KEY_ACTIVE_EMAIL = "active_email"
  private const val KEY_IS_LOGGED_IN = "is_logged_in"
  private const val PBKDF2_ITERATIONS = 120_000
  private const val KEY_LENGTH_BITS = 256

  private fun prefs(context: Context) =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  fun normalizeEmail(raw: String): String = raw.trim().lowercase()

  fun isValidEmail(raw: String): Boolean {
    val normalized = normalizeEmail(raw)
    if (normalized.isBlank() || normalized.length > 150) return false
    return Patterns.EMAIL_ADDRESS.matcher(normalized).matches()
  }

  private fun readAccountsMap(context: Context): JSONObject {
    val raw = prefs(context).getString(KEY_ACCOUNTS_JSON, null) ?: return JSONObject()
    return try {
      JSONObject(raw)
    } catch (_: Exception) {
      JSONObject()
    }
  }

  private fun writeAccountsMap(context: Context, json: JSONObject) {
    prefs(context).edit().putString(KEY_ACCOUNTS_JSON, json.toString()).apply()
  }

  private fun generateSalt(): ByteArray {
    val bytes = ByteArray(16)
    SecureRandom().nextBytes(bytes)
    return bytes
  }

  private fun hashPassword(salt: ByteArray, password: String): String {
    val spec = PBEKeySpec(password.toCharArray(), salt, PBKDF2_ITERATIONS, KEY_LENGTH_BITS)
    val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
    val hash = factory.generateSecret(spec).encoded
    return hash.joinToString("") { "%02x".format(it) }
  }

  fun userIdForEmail(email: String): String {
    val normalized = normalizeEmail(email)
    val digest = MessageDigest.getInstance("SHA-256")
      .digest(normalized.toByteArray(Charsets.UTF_8))
      .joinToString("") { "%02x".format(it) }
    return "email_${digest.take(24)}"
  }

  fun hasRegisteredAccount(context: Context): Boolean {
    return readAccountsMap(context).length() > 0
  }

  fun getLastEmail(context: Context): String {
    val saved = prefs(context).getString(KEY_ACTIVE_EMAIL, "").orEmpty()
    if (saved.isNotBlank()) return saved
    val accounts = readAccountsMap(context)
    val keys = accounts.keys()
    return if (keys.hasNext()) keys.next() else ""
  }

  fun isLoggedIn(context: Context): Boolean {
    return prefs(context).getBoolean(KEY_IS_LOGGED_IN, false) && getLastEmail(context).isNotBlank()
  }

  fun markSessionLoggedIn(context: Context, email: String) {
    val normalized = normalizeEmail(email)
    prefs(context).edit()
      .putBoolean(KEY_IS_LOGGED_IN, true)
      .putString(KEY_ACTIVE_EMAIL, normalized)
      .apply()
  }

  fun logout(context: Context) {
    prefs(context).edit()
      .putBoolean(KEY_IS_LOGGED_IN, false)
      .apply()
  }

  fun registerAccount(
    context: Context,
    rawEmail: String,
    password: String,
    confirmPassword: String,
  ): Result<String> {
    val email = normalizeEmail(rawEmail)
    if (!isValidEmail(email)) {
      return Result.failure(IllegalArgumentException("Enter a valid email address."))
    }
    if (password.length < 6) {
      return Result.failure(IllegalArgumentException("Password must be at least 6 characters."))
    }
    if (password != confirmPassword) {
      return Result.failure(IllegalArgumentException("Passwords do not match."))
    }
    val accounts = readAccountsMap(context)
    if (accounts.has(email)) {
      return Result.failure(IllegalArgumentException("An account with this email already exists. Please login."))
    }
    val saltBytes = generateSalt()
    val saltBase64 = Base64.encodeToString(saltBytes, Base64.NO_WRAP)
    val hash = hashPassword(saltBytes, password)
    val entry = JSONObject().apply {
      put("salt", saltBase64)
      put("hash", hash)
    }
    accounts.put(email, entry)
    writeAccountsMap(context, accounts)
    return Result.success(email)
  }

  fun verifyCredentials(
    context: Context,
    rawEmail: String,
    password: String,
  ): Result<String> {
    val email = normalizeEmail(rawEmail)
    if (!isValidEmail(email)) {
      return Result.failure(IllegalArgumentException("Enter a valid email address."))
    }
    if (password.isEmpty()) {
      return Result.failure(IllegalArgumentException("Enter your password."))
    }
    val accounts = readAccountsMap(context)
    if (accounts.length() == 0) {
      return Result.failure(IllegalStateException("No account registered yet. Tap Register to create an account."))
    }
    val entry = accounts.optJSONObject(email)
      ?: return Result.failure(IllegalArgumentException("Email not registered. Tap Register to create login."))
    val saltBase64 = entry.optString("salt", "")
    val expectedHash = entry.optString("hash", "")
    if (saltBase64.isBlank() || expectedHash.isBlank()) {
      return Result.failure(IllegalArgumentException("Incorrect email or password."))
    }
    val saltBytes = try {
      Base64.decode(saltBase64, Base64.NO_WRAP)
    } catch (_: Exception) {
      return Result.failure(IllegalArgumentException("Incorrect email or password."))
    }
    val actualHash = hashPassword(saltBytes, password)
    if (!MessageDigest.isEqual(
        expectedHash.toByteArray(Charsets.UTF_8),
        actualHash.toByteArray(Charsets.UTF_8)
      )
    ) {
      return Result.failure(IllegalArgumentException("Incorrect email or password."))
    }
    return Result.success(email)
  }

  fun resetPassword(
    context: Context,
    rawEmail: String,
    newPassword: String,
    confirmPassword: String,
  ): Result<String> {
    val email = normalizeEmail(rawEmail)
    if (!isValidEmail(email)) {
      return Result.failure(IllegalArgumentException("Enter a valid email address."))
    }
    if (newPassword.length < 6) {
      return Result.failure(IllegalArgumentException("Password must be at least 6 characters."))
    }
    if (newPassword != confirmPassword) {
      return Result.failure(IllegalArgumentException("Passwords do not match."))
    }
    val accounts = readAccountsMap(context)
    if (!accounts.has(email)) {
      return Result.failure(IllegalArgumentException("Email address is not registered."))
    }
    val saltBytes = generateSalt()
    val saltBase64 = Base64.encodeToString(saltBytes, Base64.NO_WRAP)
    val hash = hashPassword(saltBytes, newPassword)
    accounts.put(
      email,
      JSONObject().apply {
        put("salt", saltBase64)
        put("hash", hash)
      }
    )
    writeAccountsMap(context, accounts)
    return Result.success(email)
  }
}
