package com.example.data

import java.text.SimpleDateFormat
import java.util.Locale

/**
 * Mutually exclusive expense buckets used across Dashboard, Travel Revenue Performance Report,
 * Expense History, CSV exports, and PDF reports. Every database transaction belongs to exactly
 * one bucket so no amount is ever mixed, transferred, or double-counted.
 */
enum class ExpenseBucket(val label: String) {
  TRIP_EXPENSES("Trip Expenses"),
  EMI_EXPENSES("EMI Expenses"),
  PAYMENTS("Payments"),
  OTHER_EXPENSES("Other Expenses"),
}

data class TripExpenseDetails(
  val fuel: Long = 0L,
  val driverBata: Long = 0L,
  val tollGate: Long = 0L,
  val parking: Long = 0L,
  val otherTrip: Long = 0L,
) {
  val total: Long
    get() = fuel + driverBata + tollGate + parking + otherTrip
}

data class PaymentCategoryTotal(
  val category: String,
  val count: Int,
  val amount: Long,
)

data class ExpenseHistoryItem(
  val id: String,
  val bucket: ExpenseBucket,
  val categoryLabel: String,
  val date: String,
  val dateMillis: Long,
  val title: String,
  val description: String,
  val paymentMode: String = "",
  val paymentStatus: String = "",
  val referenceNumber: String = "",
  val linkedTripLabel: String = "",
  val amount: Long,
  val sourceBooking: Booking? = null,
  val sourcePayment: PaymentRecord? = null,
  val sourceVehicle: Vehicle? = null,
)

data class CategoryFinancialSummary(
  val validBookingsCount: Int,
  val totalTripRevenue: Long,
  val realizedRevenue: Long,
  val pendingRevenue: Long,
  val totalGstCollected: Long,
  val tripExpenses: TripExpenseDetails,
  val emiExpenses: Long,
  val emiCount: Int,
  val paymentsTotal: Long,
  val paymentsCount: Int,
  val paymentCategoryBreakdown: List<PaymentCategoryTotal>,
  val otherPaymentExpenses: Long,
  val otherPaymentCount: Int,
  val vehicleMaintenanceExpenses: Long,
  val vehicleMaintenanceCount: Int,
  val otherExpensesTotal: Long,
  val totalExpenses: Long,
  val netProfit: Long,
  val historyItems: List<ExpenseHistoryItem>,
) {
  val netMarginPercent: Double
    get() = if (totalTripRevenue <= 0L) 0.0 else (netProfit.toDouble() / totalTripRevenue.toDouble()) * 100.0
}

/**
 * Classifies a PaymentRecord into its single, mutually exclusive ExpenseBucket.
 * - EMI payments -> EMI_EXPENSES
 * - Other / Miscellaneous / Office operational payments -> OTHER_EXPENSES
 * - All other named Payment section categories (Salaries, Rent, Maintenance, Advance, Food & Beverages, etc.) -> PAYMENTS
 */
fun classifyPaymentBucket(payment: PaymentRecord): ExpenseBucket {
  val cat = payment.paymentCategory.trim().lowercase(Locale.ROOT)
  return when {
    cat == "emi payment" || cat == "emi" || cat.contains("emi") -> ExpenseBucket.EMI_EXPENSES
    cat.isBlank() ||
      cat == "other" ||
      cat == "other expense" ||
      cat == "other expenses" ||
      cat == "misc" ||
      cat == "miscellaneous" ||
      cat == "office" ||
      cat == "office & misc" -> ExpenseBucket.OTHER_EXPENSES
    else -> ExpenseBucket.PAYMENTS
  }
}

private fun parseDateMillisSafe(rawDate: String): Long {
  val clean = formatToDdMmYyyy(rawDate).trim()
  if (clean.isBlank()) return 0L
  val patterns = listOf("dd-MM-yyyy", "yyyy-MM-dd", "dd/MM/yyyy")
  for (pattern in patterns) {
    try {
      val sdf = SimpleDateFormat(pattern, Locale.US).apply { isLenient = false }
      val parsed = sdf.parse(clean)
      if (parsed != null) return parsed.time
    } catch (_: Exception) {
    }
  }
  return 0L
}

fun formatLinkedBookingLabel(booking: Booking): String {
  val customer = booking.customerName.trim().ifBlank { "Customer" }
  val route = listOf(booking.pickupLocation.trim(), booking.dropLocation.trim())
    .filter { it.isNotBlank() }
    .joinToString(" → ")
    .ifBlank { "Trip" }
  val dateStr = formatToDdMmYyyy(booking.tripDate).trim()
  return if (dateStr.isNotBlank()) "$customer • $route ($dateStr)" else "$customer • $route"
}

/**
 * Computes the complete category-wise financial breakdown from actual database records:
 * - bookings (valid non-cancelled trips for revenue, GST, and exact entered Trip Expenses)
 * - payments (deduplicated by ID, partitioned strictly into EMI Expenses, Payments by category, and Other Expenses)
 * - vehicles (deduplicated by ID, maintenanceCost counted once under Other Expenses)
 *
 * Optionally pass [allBookingsForLinking] so payments linked to a booking always resolve their trip label
 * even when [bookings] is date-filtered.
 */
fun computeCategoryFinancialSummary(
  bookings: List<Booking>,
  payments: List<PaymentRecord>,
  vehicles: List<Vehicle> = emptyList(),
  allBookingsForLinking: List<Booking> = bookings,
): CategoryFinancialSummary {
  val validBookings = bookings
    .distinctBy { it.id.ifBlank { "${it.tripDate}_${it.customerName}_${it.totalAmount}" } }
    .filter { !it.tripStatus.equals("Cancelled", ignoreCase = true) }

  val bookingsById = allBookingsForLinking
    .filter { it.id.isNotBlank() }
    .associateBy { it.id }

  val dedupPayments = payments.distinctBy {
    it.id.ifBlank { "${it.paymentDate}_${it.paymentCategory}_${it.paidTo}_${it.amount}" }
  }

  val dedupVehicles = vehicles.distinctBy {
    it.id.ifBlank { "${it.registrationNumber}_${it.modelName}_${it.maintenanceCost}" }
  }

  val totalTripRevenue = validBookings.sumOf { it.totalAmount.coerceAtLeast(0L) }
  val realizedRevenue = validBookings
    .filter { it.paymentStatus.equals("Paid", ignoreCase = true) }
    .sumOf { it.totalAmount.coerceAtLeast(0L) }
  val pendingRevenue = validBookings
    .filter { !it.paymentStatus.equals("Paid", ignoreCase = true) }
    .sumOf { it.totalAmount.coerceAtLeast(0L) }
  val totalGstCollected = validBookings.sumOf { it.gstAmount.coerceAtLeast(0L) }

  var fuelSum = 0L
  var bataSum = 0L
  var tollSum = 0L
  var parkingSum = 0L
  var otherTripSum = 0L

  val history = mutableListOf<ExpenseHistoryItem>()

  validBookings.forEach { b ->
    val f = b.fuelExpense.coerceAtLeast(0L)
    val db = b.driverBata.coerceAtLeast(0L)
    val tl = b.tollExpense.coerceAtLeast(0L)
    val pk = b.parkingExpense.coerceAtLeast(0L)
    val ot = b.otherExpense.coerceAtLeast(0L)
    fuelSum += f
    bataSum += db
    tollSum += tl
    parkingSum += pk
    otherTripSum += ot

    val tripTotal = f + db + tl + pk + ot
    val breakdownParts = buildList {
      if (f > 0L) add("Fuel: ₹$f")
      if (db > 0L) add("Driver Bata: ₹$db")
      if (tl > 0L) add("Toll Gate: ₹$tl")
      if (pk > 0L) add("Parking: ₹$pk")
      if (ot > 0L) add("Other Trip: ₹$ot")
    }
    val desc = buildString {
      append("Driver: ${b.driverName.ifBlank { "N/A" }} • Vehicle: ${b.vehicleNumber.ifBlank { "N/A" }}")
      if (breakdownParts.isNotEmpty()) {
        append(" | ${breakdownParts.joinToString(", ")}")
      }
      if (b.expenseNotes.isNotBlank()) {
        append(" | Notes: ${b.expenseNotes.trim()}")
      }
    }
    val tripDateFormatted = formatToDdMmYyyy(b.tripDate)
    history.add(
      ExpenseHistoryItem(
        id = "trip_${b.id.ifBlank { "${b.tripDate}_${b.customerName}" }}",
        bucket = ExpenseBucket.TRIP_EXPENSES,
        categoryLabel = "Trip Expense",
        date = tripDateFormatted.ifBlank { "-" },
        dateMillis = parseDateMillisSafe(b.tripDate),
        title = "${b.customerName.ifBlank { "Customer" }} • ${b.pickupLocation} → ${b.dropLocation}",
        description = desc,
        linkedTripLabel = formatLinkedBookingLabel(b),
        amount = tripTotal,
        sourceBooking = b,
      )
    )
  }

  val tripExpenseDetails = TripExpenseDetails(
    fuel = fuelSum,
    driverBata = bataSum,
    tollGate = tollSum,
    parking = parkingSum,
    otherTrip = otherTripSum,
  )

  var emiSum = 0L
  var emiCount = 0
  var paymentsSum = 0L
  var paymentsCount = 0
  val paymentCategoryMap = linkedMapOf<String, Pair<Int, Long>>()
  var otherPaymentSum = 0L
  var otherPaymentCount = 0

  dedupPayments.forEach { p ->
    val amt = p.amount.coerceAtLeast(0L)
    val bucket = classifyPaymentBucket(p)
    val cleanCat = p.paymentCategory.trim().ifBlank { "Other" }
    when (bucket) {
      ExpenseBucket.EMI_EXPENSES -> {
        emiSum += amt
        emiCount += 1
      }
      ExpenseBucket.PAYMENTS -> {
        paymentsSum += amt
        paymentsCount += 1
        val prev = paymentCategoryMap[cleanCat] ?: (0 to 0L)
        paymentCategoryMap[cleanCat] = (prev.first + 1) to (prev.second + amt)
      }
      ExpenseBucket.OTHER_EXPENSES -> {
        otherPaymentSum += amt
        otherPaymentCount += 1
      }
      ExpenseBucket.TRIP_EXPENSES -> Unit
    }

    val linkedBooking = p.bookingId.takeIf { it.isNotBlank() }?.let { bookingsById[it] }
    val titleText = listOf(cleanCat, p.paidTo.trim())
      .filter { it.isNotBlank() }
      .joinToString(" — ")
      .ifBlank { cleanCat }
    val descText = listOfNotNull(
      p.paymentNotes.trim().takeIf { it.isNotBlank() },
      p.referenceNumber.trim().takeIf { it.isNotBlank() }?.let { "Ref: $it" }
    ).joinToString(" • ").ifBlank { cleanCat }

    val catBadge = when (bucket) {
      ExpenseBucket.EMI_EXPENSES -> "EMI Expense"
      ExpenseBucket.OTHER_EXPENSES -> "Other Expense"
      ExpenseBucket.PAYMENTS -> "Payment • $cleanCat"
      ExpenseBucket.TRIP_EXPENSES -> "Trip Expense"
    }

    history.add(
      ExpenseHistoryItem(
        id = "pay_${p.id.ifBlank { "${p.paymentDate}_${p.amount}_$cleanCat" }}",
        bucket = bucket,
        categoryLabel = catBadge,
        date = formatToDdMmYyyy(p.paymentDate).ifBlank { "-" },
        dateMillis = parseDateMillisSafe(p.paymentDate),
        title = titleText,
        description = descText,
        paymentMode = p.paymentChannel.ifBlank { "UPI" },
        paymentStatus = p.paymentStatus.ifBlank { "Paid" },
        referenceNumber = p.referenceNumber.trim(),
        linkedTripLabel = linkedBooking?.let { formatLinkedBookingLabel(it) } ?: "",
        amount = amt,
        sourcePayment = p,
      )
    )
  }

  var vehicleMaintSum = 0L
  var vehicleMaintCount = 0
  dedupVehicles.forEach { v ->
    val mCost = v.maintenanceCost.coerceAtLeast(0L)
    if (mCost > 0L) {
      vehicleMaintSum += mCost
      vehicleMaintCount += 1
      history.add(
        ExpenseHistoryItem(
          id = "veh_${v.id.ifBlank { v.registrationNumber }}",
          bucket = ExpenseBucket.OTHER_EXPENSES,
          categoryLabel = "Other Expense • Vehicle Maintenance",
          date = formatToDdMmYyyy(v.serviceDate).ifBlank { "-" },
          dateMillis = parseDateMillisSafe(v.serviceDate),
          title = "${v.modelName.ifBlank { "Vehicle" }} (${v.registrationNumber.ifBlank { "N/A" }})",
          description = v.serviceNotes.trim().ifBlank { "Fleet vehicle maintenance & service cost" },
          amount = mCost,
          sourceVehicle = v,
        )
      )
    }
  }

  val paymentCategoryBreakdown = paymentCategoryMap.entries
    .map { (cat, pair) -> PaymentCategoryTotal(category = cat, count = pair.first, amount = pair.second) }
    .sortedByDescending { it.amount }

  val otherExpensesTotal = otherPaymentSum + vehicleMaintSum
  val totalExpenses = tripExpenseDetails.total + emiSum + paymentsSum + otherExpensesTotal
  val netProfit = totalTripRevenue - totalExpenses - totalGstCollected

  history.sortByDescending { it.dateMillis }

  return CategoryFinancialSummary(
    validBookingsCount = validBookings.size,
    totalTripRevenue = totalTripRevenue,
    realizedRevenue = realizedRevenue,
    pendingRevenue = pendingRevenue,
    totalGstCollected = totalGstCollected,
    tripExpenses = tripExpenseDetails,
    emiExpenses = emiSum,
    emiCount = emiCount,
    paymentsTotal = paymentsSum,
    paymentsCount = paymentsCount,
    paymentCategoryBreakdown = paymentCategoryBreakdown,
    otherPaymentExpenses = otherPaymentSum,
    otherPaymentCount = otherPaymentCount,
    vehicleMaintenanceExpenses = vehicleMaintSum,
    vehicleMaintenanceCount = vehicleMaintCount,
    otherExpensesTotal = otherExpensesTotal,
    totalExpenses = totalExpenses,
    netProfit = netProfit,
    historyItems = history,
  )
}
