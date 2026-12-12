package com.example.auth

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class SubscriptionPlan(
  val id: String,
  val name: String,
  val priceInr: Int,
  val durationDays: Int,
  val billingCycleLabel: String,
  val badge: String?,
  val tagline: String,
  val features: List<String>,
)

data class SubscriptionStatus(
  val planId: String,
  val planName: String,
  val priceInr: Int,
  val isTrial: Boolean,
  val couponCode: String,
  val activatedAtMillis: Long,
  val expiresAtMillis: Long,
) {
  fun isActive(nowMillis: Long = System.currentTimeMillis()): Boolean {
    return expiresAtMillis > nowMillis
  }
}

data class CompanyRegistration(
  val companyName: String,
  val ownerName: String,
  val businessEmail: String,
  val mobileNumber: String,
  val gstin: String,
  val companyAddress: String,
  val cityState: String,
  val paymentMethod: String,
  val selectedPlanId: String,
  val registeredAtMillis: Long,
)

object SubscriptionStore {
  private const val PREFS_NAME = "fleet_crm_subscriptions"
  const val TRIAL_COUPON_CODE = "Demo1day"
  private const val ONE_DAY_MILLIS = 24L * 60L * 60L * 1000L
  private const val DAY_MILLIS = 24L * 60L * 60L * 1000L

  val PLANS: List<SubscriptionPlan> = listOf(
    SubscriptionPlan(
      id = "MONTHLY_99",
      name = "Monthly Plan",
      priceInr = 99,
      durationDays = 30,
      billingCycleLabel = "/ month (30 days)",
      badge = null,
      tagline = "Flexible monthly access for growing travel agencies.",
      features = listOf(
        "Unlimited Bookings, Leads & Tax Invoices",
        "Fleet Maintenance, Drivers & Trip Expenses",
        "Payments Ledger, GST Reports & PDF Exports"
      )
    ),
    SubscriptionPlan(
      id = "SIX_MONTHS_599",
      name = "6 Months Plan",
      priceInr = 599,
      durationDays = 180,
      billingCycleLabel = "/ 6 months (180 days)",
      badge = "POPULAR",
      tagline = "Uninterrupted half-yearly SaaS fleet operations.",
      features = listOf(
        "All Monthly Plan SaaS Modules Included",
        "Complete Customer Accounts & Payment Tracking",
        "GST Filing Statements & Unlimited Downloads"
      )
    ),
    SubscriptionPlan(
      id = "YEARLY_999",
      name = "1 Year Plan",
      priceInr = 999,
      durationDays = 365,
      billingCycleLabel = "/ year (365 days)",
      badge = "BEST VALUE",
      tagline = "Maximum savings for full-year fleet & travel CRM.",
      features = listOf(
        "Full-Year Access to All FleetCRM SaaS Tools",
        "Save ₹189 compared to Monthly billing",
        "Unlimited Invoices, GST Slabs, Profit & Loss Reports"
      )
    )
  )

  private fun key(userId: String, field: String): String = "sub_${userId}_$field"

  fun getStatus(context: Context, userId: String): SubscriptionStatus? {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val planId = prefs.getString(key(userId, "plan_id"), null) ?: return null
    val planName = prefs.getString(key(userId, "plan_name"), "") ?: ""
    val priceInr = prefs.getInt(key(userId, "price_inr"), 0)
    val isTrial = prefs.getBoolean(key(userId, "is_trial"), false)
    val couponCode = prefs.getString(key(userId, "coupon_code"), "") ?: ""
    val activatedAt = prefs.getLong(key(userId, "activated_at"), 0L)
    val expiresAt = prefs.getLong(key(userId, "expires_at"), 0L)
    if (expiresAt <= 0L) return null
    return SubscriptionStatus(
      planId = planId,
      planName = planName,
      priceInr = priceInr,
      isTrial = isTrial,
      couponCode = couponCode,
      activatedAtMillis = activatedAt,
      expiresAtMillis = expiresAt
    )
  }

  fun hasActiveAccess(context: Context, userId: String): Boolean {
    return getStatus(context, userId)?.isActive() == true
  }

  /**
   * Validates coupon code `Demo1day` (case-insensitive) and grants 24-hour SaaS free trial access.
   * Returns Pair(newStatus, errorMessage).
   */
  fun redeemTrialCoupon(
    context: Context,
    userId: String,
    rawCode: String,
  ): Pair<SubscriptionStatus?, String?> {
    val cleaned = rawCode.trim()
    if (cleaned.isEmpty()) {
      return null to "Please enter coupon code Demo1day to activate your 1-day free trial."
    }
    if (!cleaned.equals(TRIAL_COUPON_CODE, ignoreCase = true)) {
      return null to "Invalid coupon code. Enter Demo1day to start your 1-day free trial."
    }
    val now = System.currentTimeMillis()
    val status = SubscriptionStatus(
      planId = "TRIAL_1_DAY",
      planName = "1-Day Free Trial (Demo1day)",
      priceInr = 0,
      isTrial = true,
      couponCode = TRIAL_COUPON_CODE,
      activatedAtMillis = now,
      expiresAtMillis = now + ONE_DAY_MILLIS
    )
    saveStatus(context, userId, status)
    return status to null
  }

  fun activatePlan(
    context: Context,
    userId: String,
    planId: String,
  ): SubscriptionStatus? {
    val plan = PLANS.firstOrNull { it.id == planId } ?: return null
    val now = System.currentTimeMillis()
    val status = SubscriptionStatus(
      planId = plan.id,
      planName = plan.name,
      priceInr = plan.priceInr,
      isTrial = false,
      couponCode = "",
      activatedAtMillis = now,
      expiresAtMillis = now + plan.durationDays.toLong() * DAY_MILLIS
    )
    saveStatus(context, userId, status)
    return status
  }

  private fun saveStatus(context: Context, userId: String, status: SubscriptionStatus) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit()
      .putString(key(userId, "plan_id"), status.planId)
      .putString(key(userId, "plan_name"), status.planName)
      .putInt(key(userId, "price_inr"), status.priceInr)
      .putBoolean(key(userId, "is_trial"), status.isTrial)
      .putString(key(userId, "coupon_code"), status.couponCode)
      .putLong(key(userId, "activated_at"), status.activatedAtMillis)
      .putLong(key(userId, "expires_at"), status.expiresAtMillis)
      .apply()
  }

  fun getCompanyRegistration(context: Context, userId: String): CompanyRegistration? {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val companyName = prefs.getString(key(userId, "company_name"), null)?.trim()
    if (companyName.isNullOrBlank()) return null
    return CompanyRegistration(
      companyName = companyName,
      ownerName = prefs.getString(key(userId, "owner_name"), "")?.trim().orEmpty(),
      businessEmail = prefs.getString(key(userId, "business_email"), "")?.trim().orEmpty(),
      mobileNumber = prefs.getString(key(userId, "mobile_number"), "")?.trim().orEmpty(),
      gstin = prefs.getString(key(userId, "gstin"), "")?.trim().orEmpty(),
      companyAddress = prefs.getString(key(userId, "company_address"), "")?.trim().orEmpty(),
      cityState = prefs.getString(key(userId, "city_state"), "")?.trim().orEmpty(),
      paymentMethod = prefs.getString(key(userId, "payment_method"), "UPI")?.trim().orEmpty().ifBlank { "UPI" },
      selectedPlanId = prefs.getString(key(userId, "selected_plan_id"), "MONTHLY_99")?.trim().orEmpty().ifBlank { "MONTHLY_99" },
      registeredAtMillis = prefs.getLong(key(userId, "company_registered_at"), 0L)
    )
  }

  fun saveCompanyRegistration(
    context: Context,
    userId: String,
    registration: CompanyRegistration,
  ) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit()
      .putString(key(userId, "company_name"), registration.companyName.trim())
      .putString(key(userId, "owner_name"), registration.ownerName.trim())
      .putString(key(userId, "business_email"), registration.businessEmail.trim())
      .putString(key(userId, "mobile_number"), registration.mobileNumber.trim())
      .putString(key(userId, "gstin"), registration.gstin.trim().uppercase(Locale.ROOT))
      .putString(key(userId, "company_address"), registration.companyAddress.trim())
      .putString(key(userId, "city_state"), registration.cityState.trim())
      .putString(key(userId, "payment_method"), registration.paymentMethod.trim())
      .putString(key(userId, "selected_plan_id"), registration.selectedPlanId.trim())
      .putLong(key(userId, "company_registered_at"), registration.registeredAtMillis)
      .apply()
  }

  fun formatRemaining(expiresAtMillis: Long, nowMillis: Long = System.currentTimeMillis()): String {
    val diff = expiresAtMillis - nowMillis
    if (diff <= 0L) return "Expired"
    val totalMinutes = diff / (60L * 1000L)
    val days = totalMinutes / (24L * 60L)
    val hours = (totalMinutes % (24L * 60L)) / 60L
    val mins = totalMinutes % 60L
    return when {
      days >= 1L -> "${days}d ${hours}h remaining"
      hours >= 1L -> "${hours}h ${mins}m remaining"
      else -> "${mins.coerceAtLeast(1L)}m remaining"
    }
  }

  fun formatExpiryDate(expiresAtMillis: Long): String {
    val fmt = SimpleDateFormat("dd-MM-yyyy, hh:mm a", Locale.getDefault())
    return fmt.format(Date(expiresAtMillis))
  }
}
