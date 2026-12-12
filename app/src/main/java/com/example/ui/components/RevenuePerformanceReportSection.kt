package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.CurrencyRupee
import androidx.compose.material.icons.filled.DirectionsBus
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Route
import androidx.compose.material.icons.filled.ShowChart
import androidx.compose.material.icons.filled.TrendingUp
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.Booking
import com.example.data.PaymentRecord
import com.example.data.Vehicle
import com.example.data.formatToDdMmYyyy
import com.example.ui.formatInr
import java.util.Calendar
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt

private val ReportNavy = Color(0xFF1B367C)
private val ReportBlue = Color(0xFF2563EB)
private val ReportBlueDark = Color(0xFF1D4ED8)
private val ReportOrange = Color(0xFFEA580C)
private val ReportOrangeBright = Color(0xFFF97316)
private val ReportSky = Color(0xFF60A5FA)
private val ReportPeach = Color(0xFFFDBA74)
private val ReportAmber = Color(0xFFF59E0B)
private val ReportCardBg = Color(0xFFF4F7FC)
private val ReportCardBorder = Color(0xFFCBD5E1)
private val ReportProfitBg = Color(0xFFFFF7ED)
private val ReportProfitBorder = Color(0xFFE8A45C)
private val ReportSlate = Color(0xFF475569)

private data class ParsedDate(val day: Int, val month: Int, val year: Int, val dayOfWeekMon0: Int)

private data class ExpenseSlice(
  val label: String,
  val amount: Long,
  val percent: Int,
  val color: Color,
)

private data class SegmentMetric(
  val label: String,
  val amount: Long,
  val percent: Int,
  val color: Color,
)

private data class PeriodMetrics(
  val bookingsCount: Int,
  val revenue: Long,
  val expenses: Long,
  val netProfit: Long,
  val marginPercent: Double,
  val growthPercent: Double,
)

private data class RevenuePerformanceSnapshot(
  val fiscalYear: Int,
  val daily: PeriodMetrics,
  val dailyLocalCount: Int,
  val dailyOutstationCount: Int,
  val weeklyDayRevenues: List<Pair<String, Long>>, // Mon..Sun
  val dailyExpenseSlices: List<ExpenseSlice>,
  val monthly: PeriodMetrics,
  val monthlyAvgPerDay: Int,
  val monthlyTrendRevenues: List<Pair<String, Long>>, // Jan..Dec
  val monthlyExpenseSlices: List<ExpenseSlice>,
  val yearly: PeriodMetrics,
  val yearlySegments: List<SegmentMetric>,
  val yoyTrendPoints: List<Pair<String, Long>>,
)

private fun parseDdMmYyyy(raw: String): ParsedDate? {
  val norm = formatToDdMmYyyy(raw)
  val parts = norm.split("-", "/")
  if (parts.size != 3) return null
  val d = parts[0].toIntOrNull() ?: return null
  val m = parts[1].toIntOrNull() ?: return null
  val y = parts[2].toIntOrNull() ?: return null
  if (m !in 1..12 || d !in 1..31 || y < 2000) return null
  val cal = Calendar.getInstance().apply {
    set(Calendar.YEAR, y)
    set(Calendar.MONTH, m - 1)
    set(Calendar.DAY_OF_MONTH, d)
  }
  val dow = when (cal.get(Calendar.DAY_OF_WEEK)) {
    Calendar.MONDAY -> 0
    Calendar.TUESDAY -> 1
    Calendar.WEDNESDAY -> 2
    Calendar.THURSDAY -> 3
    Calendar.FRIDAY -> 4
    Calendar.SATURDAY -> 5
    else -> 6
  }
  return ParsedDate(d, m, y, dow)
}

internal fun formatCompactInr(amount: Long, shortSuffix: Boolean = false): String {
  val sign = if (amount < 0L) "-" else ""
  val absVal = abs(amount)
  return when {
    absVal >= 10_000_000L -> {
      val cr = absVal / 10_000_000.0
      "$sign₹${String.format(Locale.US, "%.2f", cr)} ${if (shortSuffix) "Cr" else "Crore"}"
    }
    absVal >= 100_000L -> {
      val lakh = absVal / 100_000.0
      "$sign₹${String.format(Locale.US, if (lakh >= 10.0) "%.1f" else "%.2f", lakh)} ${if (shortSuffix) "L" else "Lakh"}"
    }
    else -> formatInr(amount)
  }
}

private fun formatBarInr(amount: Long): String {
  val absVal = abs(amount)
  return when {
    absVal >= 10_000_000L -> "₹${String.format(Locale.US, "%.2f", absVal / 10_000_000.0)}Cr"
    absVal >= 100_000L -> "₹${String.format(Locale.US, "%.1f", absVal / 100_000.0)}L"
    absVal >= 1_000L -> "₹${String.format(Locale.US, "%.1f", absVal / 1_000.0)}K"
    else -> "₹$absVal"
  }
}

private fun computeMargin(netProfit: Long, revenue: Long): Double {
  if (revenue <= 0L) return 0.0
  return (netProfit.toDouble() / revenue.toDouble()) * 100.0
}

private fun computeGrowth(current: Long, previous: Long): Double {
  if (previous <= 0L) return if (current > 0L) 100.0 else 0.0
  return ((current - previous).toDouble() / previous.toDouble()) * 100.0
}

private fun buildExpenseSlices(
  bookings: List<Booking>,
  payments: List<PaymentRecord>,
  maintenanceCost: Long,
  includeMarketingLabel: Boolean,
): List<ExpenseSlice> {
  val tollsAndPermits = bookings.sumOf { it.tollCharges + it.parkingCharges }
  val tripOp = bookings.sumOf { it.expenseAmount }
  val salaries = payments
    .filter { it.paymentCategory.contains("Salar", ignoreCase = true) || it.paymentCategory.contains("Driver", ignoreCase = true) }
    .sumOf { it.amount }
  val maintFromPayments = payments
    .filter { it.paymentCategory.contains("Maint", ignoreCase = true) || it.paymentCategory.contains("EMI", ignoreCase = true) }
    .sumOf { it.amount }
  val otherPayments = payments
    .filter {
      !it.paymentCategory.contains("Salar", ignoreCase = true) &&
        !it.paymentCategory.contains("Driver", ignoreCase = true) &&
        !it.paymentCategory.contains("Maint", ignoreCase = true) &&
        !it.paymentCategory.contains("EMI", ignoreCase = true)
    }
    .sumOf { it.amount }

  val fuelAmt = if (tripOp > 0L) (tripOp * 60L) / 100L else 0L
  val driverAmt = salaries + if (tripOp > 0L) (tripOp * 40L) / 100L else 0L
  val thirdAmt = if (includeMarketingLabel) maintenanceCost + maintFromPayments else tollsAndPermits
  val fourthAmt = if (includeMarketingLabel) tollsAndPermits + otherPayments else otherPayments + maintenanceCost + maintFromPayments

  val total = (fuelAmt + driverAmt + thirdAmt + fourthAmt).coerceAtLeast(0L)
  fun pct(v: Long): Int = if (total > 0L) ((v * 100.0) / total).roundToInt() else 0

  return if (includeMarketingLabel) {
    listOf(
      ExpenseSlice("Fuel", fuelAmt, pct(fuelAmt), ReportOrangeBright),
      ExpenseSlice("Driver Wages", driverAmt, pct(driverAmt), ReportBlue),
      ExpenseSlice("Fleet & Maint", thirdAmt, pct(thirdAmt), ReportSky),
      ExpenseSlice("Tolls/Office", fourthAmt, pct(fourthAmt), ReportAmber)
    )
  } else {
    listOf(
      ExpenseSlice("Fuel", fuelAmt, pct(fuelAmt), ReportOrangeBright),
      ExpenseSlice("Driver Wages", driverAmt, pct(driverAmt), ReportBlue),
      ExpenseSlice("Tolls & Permits", thirdAmt, pct(thirdAmt), ReportSky),
      ExpenseSlice("Misc", fourthAmt, pct(fourthAmt), ReportPeach)
    )
  }
}

private fun computeRevenuePerformanceReport(
  bookings: List<Booking>,
  vehicles: List<Vehicle>,
  payments: List<PaymentRecord>,
  todayDate: String,
): RevenuePerformanceSnapshot {
  val validBookings = bookings.filter { it.tripStatus != "Cancelled" }
  val nowCal = Calendar.getInstance()
  val todayParsed = parseDdMmYyyy(todayDate) ?: ParsedDate(
    day = nowCal.get(Calendar.DAY_OF_MONTH),
    month = nowCal.get(Calendar.MONTH) + 1,
    year = nowCal.get(Calendar.YEAR),
    dayOfWeekMon0 = 0
  )

  val bookingsWithDates = validBookings.map { it to parseDdMmYyyy(it.tripDate) }
  val paymentsWithDates = payments.map { it to parseDdMmYyyy(it.paymentDate) }
  val totalMaint = vehicles.sumOf { it.maintenanceCost }

  // Daily (today)
  val dailyBookings = bookingsWithDates
    .filter { (_, d) -> d != null && d.day == todayParsed.day && d.month == todayParsed.month && d.year == todayParsed.year }
    .map { it.first }
  val dailyPayments = paymentsWithDates
    .filter { (_, d) -> d != null && d.day == todayParsed.day && d.month == todayParsed.month && d.year == todayParsed.year }
    .map { it.first }
  val dailyRev = dailyBookings.sumOf { it.totalAmount }
  val dailyExp = dailyBookings.sumOf { it.expenseAmount + it.tollCharges + it.parkingCharges } + dailyPayments.sumOf { it.amount }
  val dailyNet = dailyRev - dailyExp

  // Previous day for growth comparison
  val prevDayCal = Calendar.getInstance().apply {
    set(todayParsed.year, todayParsed.month - 1, todayParsed.day)
    add(Calendar.DAY_OF_MONTH, -1)
  }
  val prevDayRev = bookingsWithDates.filter { (_, d) ->
    d != null && d.day == prevDayCal.get(Calendar.DAY_OF_MONTH) &&
      d.month == prevDayCal.get(Calendar.MONTH) + 1 &&
      d.year == prevDayCal.get(Calendar.YEAR)
  }.sumOf { it.first.totalAmount }

  val dailyOutstation = dailyBookings.count {
    it.tripPackage.contains("Outstation", ignoreCase = true) ||
      it.tripPackage.contains("Round", ignoreCase = true) ||
      it.distanceKm >= 80L
  }
  val dailyLocal = (dailyBookings.size - dailyOutstation).coerceAtLeast(0)

  // Mon-Sun revenue trend
  val dayLabels = listOf("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
  val daySums = LongArray(7)
  bookingsWithDates.forEach { (b, d) ->
    if (d != null && d.year == todayParsed.year && d.month == todayParsed.month) {
      daySums[d.dayOfWeekMon0] += b.totalAmount
    }
  }
  if (daySums.all { it == 0L }) {
    bookingsWithDates.forEach { (b, d) ->
      if (d != null) daySums[d.dayOfWeekMon0] += b.totalAmount
    }
  }
  val weeklyTrend = dayLabels.mapIndexed { idx, label -> label to daySums[idx] }

  // Monthly (current month)
  val monthlyBookings = bookingsWithDates
    .filter { (_, d) -> d != null && d.month == todayParsed.month && d.year == todayParsed.year }
    .map { it.first }
  val monthlyPayments = paymentsWithDates
    .filter { (_, d) -> d != null && d.month == todayParsed.month && d.year == todayParsed.year }
    .map { it.first }
  val monthlyRev = monthlyBookings.sumOf { it.totalAmount }
  val monthlyMaint = vehicles.filter {
    val sd = parseDdMmYyyy(it.serviceDate)
    sd != null && sd.month == todayParsed.month && sd.year == todayParsed.year
  }.sumOf { it.maintenanceCost }
  val monthlyExp = monthlyBookings.sumOf { it.expenseAmount + it.tollCharges + it.parkingCharges } +
    monthlyPayments.sumOf { it.amount } + monthlyMaint
  val monthlyNet = monthlyRev - monthlyExp

  val prevMonthCal = Calendar.getInstance().apply {
    set(todayParsed.year, todayParsed.month - 1, 1)
    add(Calendar.MONTH, -1)
  }
  val prevMonthRev = bookingsWithDates.filter { (_, d) ->
    d != null && d.month == prevMonthCal.get(Calendar.MONTH) + 1 && d.year == prevMonthCal.get(Calendar.YEAR)
  }.sumOf { it.first.totalAmount }

  val monthLabels = listOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
  val monthSums = LongArray(12)
  bookingsWithDates.forEach { (b, d) ->
    if (d != null && d.year == todayParsed.year) {
      monthSums[d.month - 1] += b.totalAmount
    }
  }
  val monthlyTrend = monthLabels.mapIndexed { idx, label -> label to monthSums[idx] }

  // Yearly (current year, or all valid bookings if year dates are empty)
  val yearlyBookings = bookingsWithDates
    .filter { (_, d) -> d == null || d.year == todayParsed.year }
    .map { it.first }
  val yearlyPayments = paymentsWithDates
    .filter { (_, d) -> d == null || d.year == todayParsed.year }
    .map { it.first }
  val yearlyRev = yearlyBookings.sumOf { it.totalAmount }
  val yearlyExp = yearlyBookings.sumOf { it.expenseAmount + it.tollCharges + it.parkingCharges } +
    yearlyPayments.sumOf { it.amount } + totalMaint
  val yearlyNet = yearlyRev - yearlyExp
  val prevYearRev = bookingsWithDates.filter { (_, d) -> d != null && d.year == todayParsed.year - 1 }
    .sumOf { it.first.totalAmount }

  // Yearly Travel Segment Revenue
  var outstationRev = 0L
  var airportRev = 0L
  var localRev = 0L
  var corporateRev = 0L
  yearlyBookings.forEach { b ->
    val pkg = b.tripPackage.lowercase(Locale.ROOT)
    val route = "${b.pickupLocation} ${b.dropLocation}".lowercase(Locale.ROOT)
    when {
      pkg.contains("outstation") || pkg.contains("round") || b.distanceKm >= 80L -> outstationRev += b.totalAmount
      route.contains("airport") || pkg.contains("drop") -> airportRev += b.totalAmount
      b.companyName.isNotBlank() || b.vehicleCategory.contains("Tourist", ignoreCase = true) -> corporateRev += b.totalAmount
      else -> localRev += b.totalAmount
    }
  }
  val segTotal = (outstationRev + airportRev + localRev + corporateRev).coerceAtLeast(0L)
  fun segPct(v: Long): Int = if (segTotal > 0L) ((v * 100.0) / segTotal).roundToInt() else 0
  val yearlySegments = listOf(
    SegmentMetric("Intercity\nOutstation", outstationRev, segPct(outstationRev), ReportBlue),
    SegmentMetric("Airport\nTransfers", airportRev, segPct(airportRev), ReportOrangeBright),
    SegmentMetric("Local\nRentals", localRev, segPct(localRev), ReportSky),
    SegmentMetric("Corporate/\nTours", corporateRev, segPct(corporateRev), ReportPeach)
  )

  // Quarterly / YoY growth trend points (Q1..Q4 + Current YTD)
  val qSums = LongArray(4)
  bookingsWithDates.forEach { (b, d) ->
    if (d != null && d.year == todayParsed.year) {
      qSums[(d.month - 1) / 3] += b.totalAmount
    }
  }
  val yoyTrendPoints = listOf(
    "Prev Yr" to prevYearRev,
    "Q1" to qSums[0],
    "Q2" to qSums[1],
    "Q3" to qSums[2],
    "Q4" to qSums[3]
  )

  val daysElapsed = todayParsed.day.coerceAtLeast(1)

  return RevenuePerformanceSnapshot(
    fiscalYear = todayParsed.year,
    daily = PeriodMetrics(
      bookingsCount = dailyBookings.size,
      revenue = dailyRev,
      expenses = dailyExp,
      netProfit = dailyNet,
      marginPercent = computeMargin(dailyNet, dailyRev),
      growthPercent = computeGrowth(dailyRev, prevDayRev)
    ),
    dailyLocalCount = dailyLocal,
    dailyOutstationCount = dailyOutstation,
    weeklyDayRevenues = weeklyTrend,
    dailyExpenseSlices = buildExpenseSlices(dailyBookings, dailyPayments, 0L, includeMarketingLabel = false),
    monthly = PeriodMetrics(
      bookingsCount = monthlyBookings.size,
      revenue = monthlyRev,
      expenses = monthlyExp,
      netProfit = monthlyNet,
      marginPercent = computeMargin(monthlyNet, monthlyRev),
      growthPercent = computeGrowth(monthlyRev, prevMonthRev)
    ),
    monthlyAvgPerDay = (monthlyBookings.size.toDouble() / daysElapsed).roundToInt(),
    monthlyTrendRevenues = monthlyTrend,
    monthlyExpenseSlices = buildExpenseSlices(monthlyBookings, monthlyPayments, monthlyMaint, includeMarketingLabel = true),
    yearly = PeriodMetrics(
      bookingsCount = yearlyBookings.size,
      revenue = yearlyRev,
      expenses = yearlyExp,
      netProfit = yearlyNet,
      marginPercent = computeMargin(yearlyNet, yearlyRev),
      growthPercent = computeGrowth(yearlyRev, prevYearRev)
    ),
    yearlySegments = yearlySegments,
    yoyTrendPoints = yoyTrendPoints
  )
}

@Composable
fun RevenuePerformanceReportSection(
  bookings: List<Booking>,
  vehicles: List<Vehicle>,
  payments: List<PaymentRecord>,
  todayDate: String,
  modifier: Modifier = Modifier,
) {
  val report = remember(bookings, vehicles, payments, todayDate) {
    computeRevenuePerformanceReport(bookings, vehicles, payments, todayDate)
  }

  BoxWithConstraints(
    modifier = modifier
      .fillMaxWidth()
      .testTag("revenue_performance_report_section")
  ) {
    val isWide = maxWidth >= 620.dp

    Column(
      modifier = Modifier.fillMaxWidth(),
      verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
      // Top Infographic Report Header
      Surface(
        color = Color.White,
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(1.dp, ReportCardBorder),
        shadowElevation = 2.dp,
        modifier = Modifier.fillMaxWidth()
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 14.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically
        ) {
          Column(modifier = Modifier.weight(1f)) {
            Text(
              text = "DAILY, MONTHLY & YEARLY TRAVEL\nREVENUE & PERFORMANCE REPORT",
              color = ReportNavy,
              fontSize = if (isWide) 18.sp else 15.sp,
              lineHeight = if (isWide) 22.sp else 19.sp,
              fontWeight = FontWeight.ExtraBold
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
              text = "Travel Agency & Fleet Operations • Performance Analytics • FY ${report.fiscalYear}",
              color = ReportSlate,
              fontSize = 11.5.sp,
              fontWeight = FontWeight.Medium
            )
          }
          Spacer(modifier = Modifier.width(10.dp))
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Box(
              modifier = Modifier
                .size(40.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(Color(0xFFEFF6FF))
                .border(1.dp, Color(0xFFBFDBFE), RoundedCornerShape(10.dp)),
              contentAlignment = Alignment.Center
            ) {
              Icon(
                imageVector = Icons.Default.DirectionsBus,
                contentDescription = "Fleet operations",
                tint = ReportNavy,
                modifier = Modifier.size(22.dp)
              )
            }
            Box(
              modifier = Modifier
                .size(40.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(Color(0xFFFFF7ED))
                .border(1.dp, Color(0xFFFED7AA), RoundedCornerShape(10.dp)),
              contentAlignment = Alignment.Center
            ) {
              Icon(
                imageVector = Icons.Default.TrendingUp,
                contentDescription = "Revenue growth",
                tint = ReportOrange,
                modifier = Modifier.size(22.dp)
              )
            }
          }
        }
      }

      // 1) DAILY BOOKINGS, REVENUE & EXPENSES
      ReportBandCard(
        bannerTitle = "1) DAILY BOOKINGS, REVENUE & EXPENSES",
        bannerIcon = Icons.Default.CalendarMonth,
        primaryColor = ReportBlue,
        accentColor = ReportOrangeBright,
        testTag = "daily_performance_band"
      ) {
        ResponsiveMetricTripleRow(
          isWide = isWide,
          first = {
            ReportMetricMiniCard(
              icon = Icons.Default.DirectionsBus,
              iconTint = ReportBlue,
              label = "Daily Bookings",
              value = "${report.daily.bookingsCount} Trips",
              subtitle = "Local: ${report.dailyLocalCount} • Outstation: ${report.dailyOutstationCount}",
              modifier = it
            )
          },
          second = {
            ReportMetricMiniCard(
              icon = Icons.Default.CurrencyRupee,
              iconTint = ReportBlue,
              label = "Daily Revenue",
              value = formatCompactInr(report.daily.revenue),
              subtitle = "Gross fare earnings",
              modifier = it
            )
          },
          third = {
            ReportMetricMiniCard(
              icon = Icons.Default.ReceiptLong,
              iconTint = ReportOrange,
              label = "Daily Expenses",
              value = formatCompactInr(report.daily.expenses),
              subtitle = "Fuel, driver allowance, tolls",
              modifier = it
            )
          }
        )

        Spacer(modifier = Modifier.height(12.dp))

        ResponsiveAnalyticsTripleRow(
          isWide = isWide,
          first = {
            NetProfitHighlightCard(
              title = "Daily Net Profit:",
              amount = formatCompactInr(report.daily.netProfit),
              marginText = "(${String.format(Locale.US, "%.1f", report.daily.marginPercent)}% Margin)",
              modifier = it
            )
          },
          second = {
            DailyRevenueTrendChartCard(
              data = report.weeklyDayRevenues,
              modifier = it
            )
          },
          third = {
            DailyExpenseBarsCard(
              slices = report.dailyExpenseSlices,
              modifier = it
            )
          }
        )
      }

      // 2) MONTHLY BOOKINGS, REVENUE & EXPENSES
      ReportBandCard(
        bannerTitle = "2) MONTHLY BOOKINGS, REVENUE & EXPENSES",
        bannerIcon = Icons.Default.CalendarMonth,
        primaryColor = ReportOrange,
        accentColor = ReportBlue,
        testTag = "monthly_performance_band"
      ) {
        ResponsiveMetricTripleRow(
          isWide = isWide,
          first = {
            ReportMetricMiniCard(
              icon = Icons.Default.Route,
              iconTint = ReportOrange,
              label = "Monthly Bookings",
              value = "${report.monthly.bookingsCount} Trips",
              subtitle = "${formatSignedPercent(report.monthly.growthPercent)} MoM • Avg ${report.monthlyAvgPerDay}/day",
              modifier = it
            )
          },
          second = {
            ReportMetricMiniCard(
              icon = Icons.Default.ShowChart,
              iconTint = ReportBlue,
              label = "Monthly Revenue",
              value = formatCompactInr(report.monthly.revenue),
              subtitle = "Current month gross",
              modifier = it
            )
          },
          third = {
            ReportMetricMiniCard(
              icon = Icons.Default.AccountBalanceWallet,
              iconTint = ReportOrange,
              label = "Monthly Expenses",
              value = formatCompactInr(report.monthly.expenses),
              subtitle = "Fleet maintenance, salaries, office",
              modifier = it
            )
          }
        )

        Spacer(modifier = Modifier.height(12.dp))

        ResponsiveAnalyticsTripleRow(
          isWide = isWide,
          first = {
            NetProfitHighlightCard(
              title = "Monthly Net Profit:",
              amount = formatCompactInr(report.monthly.netProfit),
              marginText = "(${String.format(Locale.US, "%.1f", report.monthly.marginPercent)}% Margin)",
              modifier = it
            )
          },
          second = {
            MonthlyRevenueTrendChartCard(
              data = report.monthlyTrendRevenues,
              modifier = it
            )
          },
          third = {
            MonthlyExpensePieCard(
              slices = report.monthlyExpenseSlices,
              modifier = it
            )
          }
        )
      }

      // 3) YEARLY BOOKINGS, REVENUE & EXPENSES + SUMMARY TABLE
      ReportBandCard(
        bannerTitle = "3) YEARLY BOOKINGS, REVENUE & EXPENSES",
        bannerIcon = Icons.Default.TrendingUp,
        primaryColor = ReportBlueDark,
        accentColor = ReportOrangeBright,
        testTag = "yearly_performance_band"
      ) {
        ResponsiveMetricTripleRow(
          isWide = isWide,
          first = {
            ReportMetricMiniCard(
              icon = Icons.Default.Verified,
              iconTint = ReportBlueDark,
              label = "Yearly Bookings",
              value = "${report.yearly.bookingsCount} Trips",
              subtitle = "${formatSignedPercent(report.yearly.growthPercent)} YoY • Outstation & Local",
              modifier = it
            )
          },
          second = {
            ReportMetricMiniCard(
              icon = Icons.Default.EmojiEvents,
              iconTint = ReportOrange,
              label = "Yearly Revenue",
              value = formatCompactInr(report.yearly.revenue),
              subtitle = "Total gross travel earnings",
              modifier = it
            )
          },
          third = {
            ReportMetricMiniCard(
              icon = Icons.Default.AccountBalanceWallet,
              iconTint = ReportOrange,
              label = "Yearly Expenses",
              value = formatCompactInr(report.yearly.expenses),
              subtitle = "Total operating expenses",
              modifier = it
            )
          }
        )

        Spacer(modifier = Modifier.height(12.dp))

        ResponsiveAnalyticsTripleRow(
          isWide = isWide,
          first = {
            NetProfitHighlightCard(
              title = "Yearly Net Profit:",
              amount = formatCompactInr(report.yearly.netProfit),
              marginText = "(${String.format(Locale.US, "%.1f", report.yearly.marginPercent)}% Net Margin)",
              modifier = it
            )
          },
          second = {
            YearlySegmentRevenueChartCard(
              segments = report.yearlySegments,
              modifier = it
            )
          },
          third = {
            AnnualYoYGrowthLineCard(
              growthPercent = report.yearly.growthPercent,
              points = report.yoyTrendPoints,
              modifier = it
            )
          }
        )

        Spacer(modifier = Modifier.height(16.dp))

        PeriodSummaryComparisonTable(report = report)
      }
    }
  }
}

private fun formatSignedPercent(value: Double): String {
  val sign = if (value > 0.0) "+" else ""
  return "$sign${String.format(Locale.US, "%.1f", value)}%"
}

@Composable
private fun ReportBandCard(
  bannerTitle: String,
  bannerIcon: ImageVector,
  primaryColor: Color,
  accentColor: Color,
  testTag: String,
  content: @Composable () -> Unit,
) {
  Card(
    shape = RoundedCornerShape(18.dp),
    colors = CardDefaults.cardColors(containerColor = Color.White),
    border = BorderStroke(1.dp, ReportCardBorder),
    elevation = CardDefaults.cardElevation(defaultElevation = 3.dp),
    modifier = Modifier
      .fillMaxWidth()
      .testTag(testTag)
  ) {
    Column(modifier = Modifier.fillMaxWidth()) {
      // Top thin accent bar + bold banner header pill
      Box(
        modifier = Modifier
          .fillMaxWidth()
          .background(primaryColor)
      ) {
        Box(
          modifier = Modifier
            .fillMaxWidth()
            .height(4.dp)
            .background(accentColor)
        )
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp, vertical = 10.dp),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
          Icon(
            imageVector = bannerIcon,
            contentDescription = null,
            tint = Color.White,
            modifier = Modifier.size(18.dp)
          )
          Text(
            text = bannerTitle,
            color = Color.White,
            fontSize = 13.5.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = 0.3.sp
          )
        }
      }

      Column(
        modifier = Modifier
          .fillMaxWidth()
          .padding(14.dp)
      ) {
        content()
      }
    }
  }
}

@Composable
private fun ResponsiveMetricTripleRow(
  isWide: Boolean,
  first: @Composable (Modifier) -> Unit,
  second: @Composable (Modifier) -> Unit,
  third: @Composable (Modifier) -> Unit,
) {
  if (isWide) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
      first(Modifier.weight(1f))
      second(Modifier.weight(1f))
      third(Modifier.weight(1f))
    }
  } else {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
      first(Modifier.fillMaxWidth())
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(10.dp)
      ) {
        second(Modifier.weight(1f))
        third(Modifier.weight(1f))
      }
    }
  }
}

@Composable
private fun ResponsiveAnalyticsTripleRow(
  isWide: Boolean,
  first: @Composable (Modifier) -> Unit,
  second: @Composable (Modifier) -> Unit,
  third: @Composable (Modifier) -> Unit,
) {
  if (isWide) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
      first(Modifier.weight(1f))
      second(Modifier.weight(1.15f))
      third(Modifier.weight(1f))
    }
  } else {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
      first(Modifier.fillMaxWidth())
      second(Modifier.fillMaxWidth())
      third(Modifier.fillMaxWidth())
    }
  }
}

@Composable
private fun ReportMetricMiniCard(
  icon: ImageVector,
  iconTint: Color,
  label: String,
  value: String,
  subtitle: String,
  modifier: Modifier = Modifier,
) {
  Surface(
    color = ReportCardBg,
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(1.dp, ReportCardBorder),
    modifier = modifier
  ) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .padding(12.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
      Box(
        modifier = Modifier
          .size(38.dp)
          .clip(RoundedCornerShape(10.dp))
          .background(iconTint.copy(alpha = 0.14f)),
        contentAlignment = Alignment.Center
      ) {
        Icon(
          imageVector = icon,
          contentDescription = null,
          tint = iconTint,
          modifier = Modifier.size(21.dp)
        )
      }
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = label,
          color = Color(0xFF334155),
          fontSize = 11.5.sp,
          fontWeight = FontWeight.SemiBold,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis
        )
        Text(
          text = value,
          color = Color(0xFF0F172A),
          fontSize = 18.sp,
          fontWeight = FontWeight.ExtraBold,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis
        )
        Text(
          text = subtitle,
          color = ReportSlate,
          fontSize = 10.5.sp,
          maxLines = 2,
          lineHeight = 13.sp,
          overflow = TextOverflow.Ellipsis
        )
      }
    }
  }
}

@Composable
private fun NetProfitHighlightCard(
  title: String,
  amount: String,
  marginText: String,
  modifier: Modifier = Modifier,
) {
  Surface(
    color = ReportProfitBg,
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(1.5.dp, ReportProfitBorder),
    modifier = modifier
  ) {
    Column(
      modifier = Modifier
        .fillMaxWidth()
        .padding(horizontal = 14.dp, vertical = 16.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.Center
    ) {
      Text(
        text = title,
        color = Color(0xFF1E293B),
        fontSize = 12.5.sp,
        fontWeight = FontWeight.Bold,
        textAlign = TextAlign.Center
      )
      Spacer(modifier = Modifier.height(6.dp))
      Text(
        text = amount,
        color = Color(0xFF0F172A),
        fontSize = 24.sp,
        fontWeight = FontWeight.ExtraBold,
        textAlign = TextAlign.Center,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis
      )
      Spacer(modifier = Modifier.height(4.dp))
      Text(
        text = marginText,
        color = ReportSlate,
        fontSize = 12.sp,
        fontWeight = FontWeight.SemiBold,
        textAlign = TextAlign.Center
      )
    }
  }
}

@Composable
private fun DailyRevenueTrendChartCard(
  data: List<Pair<String, Long>>,
  modifier: Modifier = Modifier,
) {
  val maxVal = (data.maxOfOrNull { it.second } ?: 0L).coerceAtLeast(1L)
  Surface(
    color = Color.White,
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
    modifier = modifier
  ) {
    Column(modifier = Modifier.padding(12.dp)) {
      Text(
        text = "Daily Revenue Trend (Mon - Sun)",
        color = Color(0xFF0F172A),
        fontSize = 12.sp,
        fontWeight = FontWeight.ExtraBold
      )
      Spacer(modifier = Modifier.height(10.dp))
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .height(92.dp),
        horizontalArrangement = Arrangement.spacedBy(5.dp),
        verticalAlignment = Alignment.Bottom
      ) {
        data.forEachIndexed { idx, (day, amount) ->
          val frac = if (amount > 0L) (amount.toFloat() / maxVal.toFloat()).coerceIn(0.16f, 1f) else 0.08f
          val barColor = if (idx == 4 || idx == 5) ReportOrangeBright else ReportBlue
          Column(
            modifier = Modifier.weight(1f),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Bottom
          ) {
            Text(
              text = if (amount > 0L) formatBarInr(amount) else "0",
              color = Color(0xFF1E293B),
              fontSize = 8.5.sp,
              fontWeight = FontWeight.Bold,
              maxLines = 1
            )
            Spacer(modifier = Modifier.height(3.dp))
            Box(
              modifier = Modifier
                .fillMaxWidth(0.76f)
                .height((56f * frac).dp)
                .clip(RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp))
                .background(if (amount > 0L) barColor else Color(0xFFE2E8F0))
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
              text = day,
              color = ReportSlate,
              fontSize = 9.5.sp,
              fontWeight = FontWeight.Medium
            )
          }
        }
      }
    }
  }
}

@Composable
private fun DailyExpenseBarsCard(
  slices: List<ExpenseSlice>,
  modifier: Modifier = Modifier,
) {
  Surface(
    color = Color.White,
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
    modifier = modifier
  ) {
    Column(
      modifier = Modifier.padding(12.dp),
      verticalArrangement = Arrangement.spacedBy(7.dp)
    ) {
      Text(
        text = "Daily Expenses:",
        color = Color(0xFF0F172A),
        fontSize = 12.sp,
        fontWeight = FontWeight.ExtraBold
      )
      slices.forEach { slice ->
        Row(
          modifier = Modifier.fillMaxWidth(),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
          Text(
            text = slice.label,
            color = Color(0xFF334155),
            fontSize = 10.5.sp,
            fontWeight = FontWeight.Medium,
            modifier = Modifier.width(76.dp),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
          )
          Box(
            modifier = Modifier
              .weight(1f)
              .height(10.dp)
              .clip(RoundedCornerShape(999.dp))
              .background(Color(0xFFE2E8F0))
          ) {
            val fillFrac = (slice.percent / 100f).coerceIn(0f, 1f)
            if (fillFrac > 0f) {
              Box(
                modifier = Modifier
                  .fillMaxWidth(fillFrac.coerceAtLeast(0.08f))
                  .height(10.dp)
                  .clip(RoundedCornerShape(999.dp))
                  .background(slice.color)
              )
            }
          }
          Text(
            text = "${slice.percent}%",
            color = Color(0xFF0F172A),
            fontSize = 10.5.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.width(32.dp),
            textAlign = TextAlign.End
          )
        }
      }
    }
  }
}

@Composable
private fun MonthlyRevenueTrendChartCard(
  data: List<Pair<String, Long>>,
  modifier: Modifier = Modifier,
) {
  val maxVal = (data.maxOfOrNull { it.second } ?: 0L).coerceAtLeast(1L)
  val peak = data.maxByOrNull { it.second }

  Surface(
    color = Color.White,
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
    modifier = modifier
  ) {
    Column(modifier = Modifier.padding(12.dp)) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
      ) {
        Text(
          text = "Monthly Revenue & Booking Trend",
          color = Color(0xFF0F172A),
          fontSize = 12.sp,
          fontWeight = FontWeight.ExtraBold
        )
        if (peak != null && peak.second > 0L) {
          Text(
            text = "Peak: ${formatBarInr(peak.second)}",
            color = ReportOrange,
            fontSize = 10.sp,
            fontWeight = FontWeight.ExtraBold
          )
        }
      }
      Spacer(modifier = Modifier.height(8.dp))
      Canvas(
        modifier = Modifier
          .fillMaxWidth()
          .height(74.dp)
      ) {
        val count = data.size.coerceAtLeast(1)
        val slotW = size.width / count
        val barW = slotW * 0.58f
        val topPad = 10f
        val chartH = (size.height - topPad - 4f).coerceAtLeast(10f)
        val points = mutableListOf<Offset>()

        data.forEachIndexed { idx, (_, amount) ->
          val frac = if (amount > 0L) (amount.toFloat() / maxVal.toFloat()).coerceIn(0.12f, 1f) else 0.06f
          val bh = chartH * frac
          val left = idx * slotW + (slotW - barW) / 2f
          val top = size.height - bh
          drawRoundRect(
            color = if (amount > 0L) ReportBlue else Color(0xFFE2E8F0),
            topLeft = Offset(left, top),
            size = Size(barW, bh),
            cornerRadius = CornerRadius(4f, 4f)
          )
          points.add(Offset(left + barW / 2f, top.coerceAtLeast(topPad)))
        }

        if (points.size >= 2) {
          val linePath = Path().apply {
            moveTo(points.first().x, points.first().y)
            for (i in 1 until points.size) {
              lineTo(points[i].x, points[i].y)
            }
          }
          drawPath(
            path = linePath,
            color = ReportOrangeBright,
            style = Stroke(width = 2.5.dp.toPx(), cap = StrokeCap.Round)
          )
          points.forEach { pt ->
            drawCircle(color = ReportOrange, radius = 3.dp.toPx(), center = pt)
          }
        }
      }
      Spacer(modifier = Modifier.height(4.dp))
      Row(modifier = Modifier.fillMaxWidth()) {
        data.forEach { (month, _) ->
          Text(
            text = month.take(3),
            color = ReportSlate,
            fontSize = 8.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.weight(1f),
            maxLines = 1
          )
        }
      }
    }
  }
}

@Composable
private fun MonthlyExpensePieCard(
  slices: List<ExpenseSlice>,
  modifier: Modifier = Modifier,
) {
  val totalAmt = slices.sumOf { it.amount }
  Surface(
    color = Color.White,
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
    modifier = modifier
  ) {
    Column(modifier = Modifier.padding(12.dp)) {
      Text(
        text = "Monthly Expense Share",
        color = Color(0xFF0F172A),
        fontSize = 12.sp,
        fontWeight = FontWeight.ExtraBold
      )
      Spacer(modifier = Modifier.height(10.dp))
      Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
      ) {
        Canvas(modifier = Modifier.size(76.dp)) {
          if (totalAmt <= 0L) {
            drawCircle(color = Color(0xFFE2E8F0))
          } else {
            var startAngle = -90f
            slices.forEach { slice ->
              if (slice.amount > 0L) {
                val sweep = (slice.amount.toFloat() / totalAmt.toFloat()) * 360f
                drawArc(
                  color = slice.color,
                  startAngle = startAngle,
                  sweepAngle = sweep,
                  useCenter = true
                )
                startAngle += sweep
              }
            }
          }
        }
        Column(
          modifier = Modifier.weight(1f),
          verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
          slices.forEach { slice ->
            Row(
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
              Box(
                modifier = Modifier
                  .size(8.dp)
                  .clip(CircleShape)
                  .background(slice.color)
              )
              Text(
                text = "${slice.label} ${slice.percent}%",
                color = Color(0xFF1E293B),
                fontSize = 10.5.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
              )
            }
          }
        }
      }
    }
  }
}

@Composable
private fun YearlySegmentRevenueChartCard(
  segments: List<SegmentMetric>,
  modifier: Modifier = Modifier,
) {
  val maxAmt = (segments.maxOfOrNull { it.amount } ?: 0L).coerceAtLeast(1L)
  Surface(
    color = Color.White,
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
    modifier = modifier
  ) {
    Column(modifier = Modifier.padding(12.dp)) {
      Text(
        text = "Yearly Travel Segment Revenue",
        color = Color(0xFF0F172A),
        fontSize = 12.sp,
        fontWeight = FontWeight.ExtraBold
      )
      Spacer(modifier = Modifier.height(10.dp))
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .height(104.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.Bottom
      ) {
        segments.forEach { seg ->
          val frac = if (seg.amount > 0L) (seg.amount.toFloat() / maxAmt.toFloat()).coerceIn(0.24f, 1f) else 0.14f
          Column(
            modifier = Modifier.weight(1f),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Bottom
          ) {
            Text(
              text = formatBarInr(seg.amount),
              color = Color(0xFF0F172A),
              fontSize = 9.sp,
              fontWeight = FontWeight.ExtraBold,
              maxLines = 1
            )
            Spacer(modifier = Modifier.height(3.dp))
            Box(
              modifier = Modifier
                .fillMaxWidth(0.84f)
                .height((56f * frac).dp)
                .clip(RoundedCornerShape(topStart = 5.dp, topEnd = 5.dp))
                .background(if (seg.amount > 0L) seg.color else Color(0xFFE2E8F0)),
              contentAlignment = Alignment.Center
            ) {
              Text(
                text = "${seg.percent}%",
                color = if (seg.amount > 0L) Color.White else ReportSlate,
                fontSize = 9.5.sp,
                fontWeight = FontWeight.ExtraBold
              )
            }
            Spacer(modifier = Modifier.height(4.dp))
            Text(
              text = seg.label,
              color = ReportSlate,
              fontSize = 8.5.sp,
              lineHeight = 10.sp,
              textAlign = TextAlign.Center,
              maxLines = 2
            )
          }
        }
      }
    }
  }
}

@Composable
private fun AnnualYoYGrowthLineCard(
  growthPercent: Double,
  points: List<Pair<String, Long>>,
  modifier: Modifier = Modifier,
) {
  val maxAmt = (points.maxOfOrNull { it.second } ?: 0L).coerceAtLeast(1L)
  Surface(
    color = Color.White,
    shape = RoundedCornerShape(12.dp),
    border = BorderStroke(1.dp, Color(0xFFE2E8F0)),
    modifier = modifier
  ) {
    Column(modifier = Modifier.padding(12.dp)) {
      Text(
        text = "Annual YoY Revenue Growth: ${formatSignedPercent(growthPercent)}",
        color = Color(0xFF0F172A),
        fontSize = 12.sp,
        fontWeight = FontWeight.ExtraBold
      )
      Spacer(modifier = Modifier.height(10.dp))
      Canvas(
        modifier = Modifier
          .fillMaxWidth()
          .height(74.dp)
      ) {
        val count = points.size.coerceAtLeast(2)
        val stepX = (size.width - 24f) / (count - 1).coerceAtLeast(1)
        val baseY = size.height - 8f
        val topY = 12f
        val usableH = (baseY - topY).coerceAtLeast(10f)

        val offsets = points.mapIndexed { idx, (_, value) ->
          val frac = if (value > 0L) (value.toFloat() / maxAmt.toFloat()).coerceIn(0.08f, 1f) else 0.04f
          Offset(12f + idx * stepX, baseY - usableH * frac)
        }

        val fillPath = Path().apply {
          moveTo(offsets.first().x, baseY)
          offsets.forEach { lineTo(it.x, it.y) }
          lineTo(offsets.last().x, baseY)
          close()
        }
        drawPath(
          path = fillPath,
          brush = Brush.verticalGradient(
            colors = listOf(ReportOrangeBright.copy(alpha = 0.28f), ReportOrangeBright.copy(alpha = 0.02f))
          )
        )

        val strokePath = Path().apply {
          moveTo(offsets.first().x, offsets.first().y)
          for (i in 1 until offsets.size) lineTo(offsets[i].x, offsets[i].y)
        }
        drawPath(
          path = strokePath,
          color = ReportOrange,
          style = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round)
        )

        offsets.forEach { pt ->
          drawCircle(color = ReportOrange, radius = 4.dp.toPx(), center = pt)
          drawCircle(color = Color.White, radius = 1.6.dp.toPx(), center = pt)
        }
      }
      Spacer(modifier = Modifier.height(4.dp))
      Row(modifier = Modifier.fillMaxWidth()) {
        points.forEach { (label, _) ->
          Text(
            text = label,
            color = ReportSlate,
            fontSize = 9.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.weight(1f)
          )
        }
      }
    }
  }
}

@Composable
private fun PeriodSummaryComparisonTable(report: RevenuePerformanceSnapshot) {
  val rows = listOf(
    listOf(
      "Daily (Today)",
      report.daily.bookingsCount.toString(),
      formatCompactInr(report.daily.revenue, shortSuffix = true),
      formatCompactInr(report.daily.expenses, shortSuffix = true),
      formatCompactInr(report.daily.netProfit, shortSuffix = true),
      formatSignedPercent(report.daily.growthPercent)
    ),
    listOf(
      "Monthly Total",
      report.monthly.bookingsCount.toString(),
      formatCompactInr(report.monthly.revenue, shortSuffix = true),
      formatCompactInr(report.monthly.expenses, shortSuffix = true),
      formatCompactInr(report.monthly.netProfit, shortSuffix = true),
      formatSignedPercent(report.monthly.growthPercent)
    ),
    listOf(
      "Yearly Total",
      report.yearly.bookingsCount.toString(),
      formatCompactInr(report.yearly.revenue, shortSuffix = true),
      formatCompactInr(report.yearly.expenses, shortSuffix = true),
      formatCompactInr(report.yearly.netProfit, shortSuffix = true),
      formatSignedPercent(report.yearly.growthPercent)
    )
  )

  val headers = listOf("Period / Metric", "Bookings", "Revenue (₹)", "Expenses (₹)", "Net Profit (₹)", "Growth")
  val colWidths = listOf(112.dp, 72.dp, 90.dp, 90.dp, 96.dp, 72.dp)

  Box(
    modifier = Modifier
      .fillMaxWidth()
      .clip(RoundedCornerShape(10.dp))
      .border(1.dp, ReportCardBorder, RoundedCornerShape(10.dp))
      .horizontalScroll(rememberScrollState())
      .testTag("period_summary_comparison_table")
  ) {
    Column {
      Row(
        modifier = Modifier
          .background(ReportNavy)
          .padding(vertical = 10.dp, horizontal = 8.dp),
        verticalAlignment = Alignment.CenterVertically
      ) {
        headers.forEachIndexed { idx, title ->
          Text(
            text = title,
            color = Color.White,
            fontSize = 11.sp,
            fontWeight = FontWeight.ExtraBold,
            textAlign = if (idx == 0) TextAlign.Start else TextAlign.Center,
            modifier = Modifier.width(colWidths[idx])
          )
        }
      }
      rows.forEachIndexed { rowIdx, cells ->
        Row(
          modifier = Modifier
            .background(if (rowIdx % 2 == 0) Color.White else Color(0xFFF8FAFC))
            .padding(vertical = 10.dp, horizontal = 8.dp),
          verticalAlignment = Alignment.CenterVertically
        ) {
          cells.forEachIndexed { colIdx, text ->
            Text(
              text = text,
              color = if (colIdx == 4) Color(0xFF065F46) else Color(0xFF0F172A),
              fontSize = 11.5.sp,
              fontWeight = if (colIdx == 0 || colIdx == 4) FontWeight.Bold else FontWeight.Medium,
              textAlign = if (colIdx == 0) TextAlign.Start else TextAlign.Center,
              modifier = Modifier.width(colWidths[colIdx]),
              maxLines = 1,
              overflow = TextOverflow.Ellipsis
            )
          }
        }
        if (rowIdx < rows.lastIndex) {
          HorizontalDivider(color = Color(0xFFE2E8F0))
        }
      }
    }
  }
}
