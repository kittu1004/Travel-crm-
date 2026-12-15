package com.example.data

import org.junit.Assert.assertEquals
import org.junit.Test

class FinancialBreakdownEngineTest {

  @Test
  fun categoryBreakdownSeparatesAllExpenseBucketsWithoutDuplication() {
    val bookings = listOf(
      Booking(
        id = "b1",
        customerName = "Arjun Rao",
        pickupLocation = "Bengaluru",
        dropLocation = "Mysuru",
        tripStatus = "Completed",
        paymentStatus = "Paid",
        totalAmount = 12000L,
        gstAmount = 600L,
        fuelExpense = 1500L,
        driverBata = 500L,
        tollExpense = 350L,
        parkingExpense = 150L,
        otherExpense = 200L,
        expenseAmount = 2700L,
        tripDate = "10-12-2026",
      ),
      Booking(
        id = "b2",
        customerName = "Cancelled Trip",
        tripStatus = "Cancelled",
        totalAmount = 5000L,
        tollExpense = 400L,
        tripDate = "11-12-2026",
      ),
    )

    val emiPayment = PaymentRecord(
      id = "p_emi",
      paymentCategory = "EMI Payment",
      paidTo = "HDFC Bank",
      paymentNotes = "Innova Monthly EMI",
      amount = 18000L,
      paymentChannel = "Bank Transfer",
      paymentStatus = "Paid",
      paymentDate = "05-12-2026",
    )
    val salaryPayment = PaymentRecord(
      id = "p_sal",
      paymentCategory = "Salaries",
      paidTo = "Ramesh Driver",
      paymentNotes = "Monthly Salary",
      amount = 14000L,
      paymentChannel = "UPI",
      paymentStatus = "Paid",
      paymentDate = "06-12-2026",
    )
    val rentPayment = PaymentRecord(
      id = "p_rent",
      paymentCategory = "Rent",
      paidTo = "Office Landlord",
      paymentNotes = "Office Rent",
      amount = 8000L,
      paymentChannel = "Bank Transfer",
      paymentStatus = "Paid",
      paymentDate = "07-12-2026",
    )
    val otherPayment = PaymentRecord(
      id = "p_other",
      paymentCategory = "Other",
      paidTo = "Stationery & Wi-Fi",
      paymentNotes = "Office Internet & Supplies",
      amount = 1200L,
      paymentChannel = "UPI",
      paymentStatus = "Paid",
      paymentDate = "08-12-2026",
    )

    val vehicles = listOf(
      Vehicle(
        id = "v1",
        registrationNumber = "KA-01-AB-1234",
        modelName = "Toyota Innova",
        maintenanceCost = 2500L,
        serviceDate = "09-12-2026",
      )
    )

    // Intentionally pass a duplicate payment ID to verify deduplication
    val summary = computeCategoryFinancialSummary(
      bookings = bookings,
      payments = listOf(emiPayment, emiPayment, salaryPayment, rentPayment, otherPayment),
      vehicles = vehicles,
    )

    assertEquals(1, summary.validBookingsCount)
    assertEquals(12000L, summary.totalTripRevenue)
    assertEquals(600L, summary.totalGstCollected)

    // Trip Expenses individual fields
    assertEquals(1500L, summary.tripExpenses.fuel)
    assertEquals(500L, summary.tripExpenses.driverBata)
    assertEquals(350L, summary.tripExpenses.tollGate)
    assertEquals(150L, summary.tripExpenses.parking)
    assertEquals(200L, summary.tripExpenses.otherTrip)
    assertEquals(2700L, summary.tripExpenses.total)

    // EMI Expenses strictly separated
    assertEquals(18000L, summary.emiExpenses)
    assertEquals(1, summary.emiCount)

    // Non-EMI, Non-Other Payments strictly separated by category
    assertEquals(22000L, summary.paymentsTotal)
    assertEquals(2, summary.paymentsCount)
    assertEquals(2, summary.paymentCategoryBreakdown.size)
    assertEquals("Salaries", summary.paymentCategoryBreakdown[0].category)
    assertEquals(14000L, summary.paymentCategoryBreakdown[0].amount)
    assertEquals("Rent", summary.paymentCategoryBreakdown[1].category)
    assertEquals(8000L, summary.paymentCategoryBreakdown[1].amount)

    // Other Expenses (Other operational payments + Vehicle maintenance)
    assertEquals(1200L, summary.otherPaymentExpenses)
    assertEquals(2500L, summary.vehicleMaintenanceExpenses)
    assertEquals(3700L, summary.otherExpensesTotal)

    // Exact Total Expenses = Trip + EMI + Payments + Other
    val expectedTotalExpenses = 2700L + 18000L + 22000L + 3700L
    assertEquals(expectedTotalExpenses, summary.totalExpenses)

    // Exact Net Profit = Revenue - Total Expenses - GST
    assertEquals(12000L - expectedTotalExpenses - 600L, summary.netProfit)

    // Every transaction in history sums exactly to totalExpenses
    val historySum = summary.historyItems.sumOf { it.amount }
    assertEquals(summary.totalExpenses, historySum)
    assertEquals(6, summary.historyItems.size)
  }
}
