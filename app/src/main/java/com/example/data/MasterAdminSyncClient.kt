package com.example.data

import android.content.Context
import android.util.Log
import com.example.auth.SubscriptionStatus
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Background tenant-scoped sync client that links saved Android Travel CRM data
 * (company profile, active subscription/trial, bookings, and module stats)
 * to the Master Admin Dashboard API without blocking offline or Firestore operations.
 */
object MasterAdminSyncClient {
  private const val TAG = "MasterAdminSync"
  private const val PREFS_NAME = "master_admin_sync_prefs"
  private const val KEY_API_BASE_URL = "api_base_url"

  // Firebase Hosting deployment URL (active once user runs `firebase deploy`)
  const val FIREBASE_HOSTING_API_BASE_URL =
    "https://gen-lang-client-0224613684.web.app"

  // Live preview Master Admin API base URL (can also be overridden for custom Laravel deployments)
  const val DEFAULT_API_BASE_URL =
    "https://ais-dev-l66tvqdvfhd4hbcwy4g3fc-937331295206.asia-east1.run.app"

  fun getApiBaseUrl(context: Context): String {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val custom = prefs.getString(KEY_API_BASE_URL, null)?.trim().orEmpty()
    return custom.ifBlank { FIREBASE_HOSTING_API_BASE_URL }.trimEnd('/')
  }

  private fun getSyncCandidateBaseUrls(context: Context): List<String> {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val custom = prefs.getString(KEY_API_BASE_URL, null)?.trim().orEmpty().trimEnd('/')
    return listOf(custom, FIREBASE_HOSTING_API_BASE_URL, DEFAULT_API_BASE_URL)
      .filter { it.isNotBlank() }
      .distinct()
  }

  suspend fun syncSnapshot(
    context: Context,
    userEmail: String,
    ownerName: String,
    companyName: String,
    agencyGstin: String,
    subscription: SubscriptionStatus?,
    bookings: List<Booking>,
    customersCount: Int,
    vehiclesCount: Int,
    driversCount: Int,
    leadsCount: Int,
    paymentsCount: Int,
    mobileNumber: String = "",
    companyAddress: String = "",
  ) = withContext(Dispatchers.IO) {
    val cleanEmail = userEmail.trim().lowercase()
    if (!cleanEmail.contains("@")) return@withContext

    try {
      val resolvedPhone = mobileNumber.trim().ifBlank {
        bookings.firstOrNull { it.customerPhone.isNotBlank() }?.customerPhone ?: ""
      }
      val resolvedAddress = buildList {
        if (companyAddress.isNotBlank()) add(companyAddress.trim())
        if (agencyGstin.isNotBlank()) add("GSTIN: ${agencyGstin.trim()}")
      }.joinToString(" | ")
      val payload = JSONObject().apply {
        put("source", "travel_crm_android")
        put("email", cleanEmail)
        put("owner_name", ownerName.ifBlank { cleanEmail.substringBefore("@") })
        put("company_name", companyName)
        put("mobile_number", resolvedPhone)
        put("address", resolvedAddress)

        if (subscription != null) {
          put(
            "subscription",
            JSONObject().apply {
              put("plan_id", subscription.planId)
              put("plan_name", subscription.planName)
              put("price_inr", subscription.priceInr)
              put("is_trial", subscription.isTrial)
              put("coupon_code", subscription.couponCode)
              put("activated_at", subscription.activatedAtMillis)
              put("expires_at", subscription.expiresAtMillis)
            }
          )
        }

        val bookingsArray = JSONArray()
        bookings.take(200).forEachIndexed { index, b ->
          val route = listOf(b.pickupLocation, b.dropLocation)
            .filter { it.isNotBlank() }
            .joinToString(" -> ")
            .ifBlank { b.tripPackage.ifBlank { "Trip" } }
          bookingsArray.put(
            JSONObject().apply {
              put("ref", b.id.ifBlank { "AND-${index + 1}" })
              put("customer_name", b.customerName.ifBlank { "Customer" })
              put("route", route)
              put("amount_inr", if (b.totalAmount > 0L) b.totalAmount else b.baseAmount)
              put("status", b.tripStatus.ifBlank { "Active" })
              put("booking_date", b.tripDate)
            }
          )
        }
        put("bookings", bookingsArray)

        put(
          "stats",
          JSONObject().apply {
            put("bookings_count", bookings.size)
            put("customers_count", customersCount)
            put("vehicles_count", vehiclesCount)
            put("drivers_count", driversCount)
            put("leads_count", leadsCount)
            put("payments_count", paymentsCount)
          }
        )
      }

      val payloadBytes = payload.toString().toByteArray(Charsets.UTF_8)
      val candidates = getSyncCandidateBaseUrls(context)
      for (baseUrl in candidates) {
        var conn: HttpURLConnection? = null
        try {
          val endpoint = URL("$baseUrl/api/sync/crm-snapshot")
          conn = (endpoint.openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 8000
            readTimeout = 8000
            doOutput = true
            setRequestProperty("Content-Type", "application/json; charset=UTF-8")
            setRequestProperty("Accept", "application/json")
            setRequestProperty("X-Requested-With", "XMLHttpRequest")
          }
          conn.outputStream.use { os -> os.write(payloadBytes) }
          val code = conn.responseCode
          if (code in 200..299) {
            return@withContext
          }
          Log.w(TAG, "Master Admin sync ($baseUrl) returned HTTP $code")
        } catch (e: Exception) {
          Log.d(TAG, "Master Admin sync attempt failed for $baseUrl: ${e.message}")
        } finally {
          conn?.disconnect()
        }
      }
    } catch (e: Exception) {
      // Non-blocking background sync: never disrupt local/Firestore CRM workflow when offline
      Log.d(TAG, "Skipped Master Admin sync: ${e.message}")
    }
  }
}
