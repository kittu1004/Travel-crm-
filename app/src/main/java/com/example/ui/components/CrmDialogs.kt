package com.example.ui.components

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Badge
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Business
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.CurrencyRupee
import androidx.compose.material.icons.filled.DirectionsCar
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.LocalGasStation
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Payment
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Route
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material.icons.filled.UploadFile
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.data.Booking
import com.example.data.CrmSection
import com.example.data.Customer
import com.example.data.Driver
import com.example.data.Lead
import com.example.data.PaymentRecord
import com.example.data.Vehicle
import com.example.data.formatToDdMmYyyy
import com.example.ui.formatInr
import com.example.ui.theme.CanvasBackground
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSurface
import com.example.ui.theme.KpiBlueBg
import com.example.ui.theme.KpiBlueIcon
import com.example.ui.theme.KpiGreenBg
import com.example.ui.theme.KpiGreenIcon
import com.example.ui.theme.KpiOrangeBg
import com.example.ui.theme.KpiOrangeIcon
import com.example.ui.theme.KpiPurpleBg
import com.example.ui.theme.KpiPurpleIcon
import com.example.ui.theme.KpiTealBg
import com.example.ui.theme.KpiTealIcon
import com.example.ui.theme.NewBookingGreen
import com.example.ui.theme.SidebarActiveBlue
import com.example.ui.theme.TextPrimaryDark
import com.example.ui.theme.TextSecondarySlate
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

private val VEHICLE_CATEGORIES = listOf("Sedan", "Compact SUVs", "SUVs", "Tourist Travellers")
private val TRIP_DETAIL_PACKAGES = listOf(
  "Only Drop",
  "Round Trip",
  "4 Hours Rental",
  "8 Hours Rental",
  "10 Hours Rental",
  "12 Hours Rental",
  "Day Package"
)
private val LEAD_TRIP_TYPES = listOf(
  "One-Way Cab",
  "Round Trip",
  "4 Hours Rental",
  "8 Hours Rental",
  "10 Hours Rental",
  "12 Hours Rental",
  "Day Package",
  "Airport Transfer",
  "Outstation Package"
)
private val LEAD_VEHICLE_PREFERENCES = listOf(
  "AC Sedan (Dzire / Aura / Amaze)",
  "Compact SUV (Ertiga / Carens / Marazzo)",
  "SUV Cab (Innova Crysta / Hycross / Fortuner)",
  "Tourist Traveller (Tempo Traveller 12/17 Seater)",
  "Hatchback"
)
private val LEAD_PRIORITIES = listOf("Medium", "High (Urgent)", "Low")
private val PAYMENT_STATUSES = listOf("Paid", "Pending")
private val PAYMENT_CHANNELS = listOf("UPI", "Bank NEFT", "Cash", "Corporate Card")
private val DRIVER_STATUSES = listOf("Available", "On Trip", "Off Duty")
private val LEAD_SOURCES = listOf(
  "Direct Phone Call",
  "WhatsApp Inquiry",
  "Walk-In Office",
  "Website Booking",
  "Driver Referral",
  "Hotel / Travel Desk",
  "Corporate Client Referral",
  "Existing Customer",
  "Social Media / Google Ads"
)
private val LEAD_STATUSES = listOf(
  "New (Fresh Inquiry)",
  "Follow-Up Pending",
  "Quotation Sent",
  "Confirmed / Converted",
  "Lost / Closed"
)
private val COMMISSION_STATUSES = listOf(
  "None (No Commission)",
  "Pending Payout",
  "Approved",
  "Paid / Settled"
)

private fun normalizeLeadVehiclePref(raw: String?): String {
  if (raw.isNullOrBlank()) return LEAD_VEHICLE_PREFERENCES.first()
  if (raw in LEAD_VEHICLE_PREFERENCES) return raw
  return when {
    raw.contains("Compact", ignoreCase = true) -> LEAD_VEHICLE_PREFERENCES[1]
    raw.contains("Traveller", ignoreCase = true) || raw.contains("Tempo", ignoreCase = true) -> LEAD_VEHICLE_PREFERENCES[3]
    raw.contains("SUV", ignoreCase = true) -> LEAD_VEHICLE_PREFERENCES[2]
    raw.contains("Hatch", ignoreCase = true) -> LEAD_VEHICLE_PREFERENCES[4]
    else -> LEAD_VEHICLE_PREFERENCES[0]
  }
}

private fun normalizeLeadStatus(raw: String?): String {
  if (raw.isNullOrBlank()) return LEAD_STATUSES.first()
  if (raw in LEAD_STATUSES) return raw
  return when {
    raw.equals("Quoted", ignoreCase = true) -> "Quotation Sent"
    raw.equals("Converted", ignoreCase = true) -> "Confirmed / Converted"
    raw.equals("Lost", ignoreCase = true) -> "Lost / Closed"
    else -> "New (Fresh Inquiry)"
  }
}

private fun normalizeLeadSource(raw: String?): String {
  if (raw.isNullOrBlank()) return LEAD_SOURCES.first()
  if (raw in LEAD_SOURCES) return raw
  return when {
    raw.contains("WhatsApp", ignoreCase = true) -> "WhatsApp Inquiry"
    raw.contains("Website", ignoreCase = true) -> "Website Booking"
    raw.contains("Corporate", ignoreCase = true) -> "Corporate Client Referral"
    else -> "Direct Phone Call"
  }
}

private fun normalizeFleetCategory(raw: String?): String {
  return when {
    raw.isNullOrBlank() -> "Sedan"
    raw.equals("Sedans", ignoreCase = true) -> "Sedan"
    else -> raw
  }
}

@Composable
fun CrmFormModalShell(
  badgeText: String,
  badgeBg: Color = KpiBlueBg,
  badgeFg: Color = SidebarActiveBlue,
  title: String,
  subtitle: String,
  primaryButtonText: String,
  primaryButtonColor: Color = SidebarActiveBlue,
  activeSection: CrmSection = CrmSection.BOOKING_HISTORY,
  driverCount: Int = 0,
  onSelectSection: ((CrmSection) -> Unit)? = null,
  onClearFields: (() -> Unit)? = null,
  onDismiss: () -> Unit,
  onConfirm: () -> Unit,
  content: @Composable ColumnScope.() -> Unit,
) {
  Dialog(
    onDismissRequest = onDismiss,
    properties = DialogProperties(usePlatformDefaultWidth = false)
  ) {
    Surface(
      shape = RoundedCornerShape(0.dp),
      color = Color(0xFFEFF4FF),
      tonalElevation = 8.dp,
      shadowElevation = 18.dp,
      modifier = Modifier.fillMaxSize()
    ) {
      Column(modifier = Modifier.fillMaxSize()) {
            // Vibrant Navy-to-Royal-Blue & Cyan-Purple Wave Modal Header
            Box(
              modifier = Modifier
                .fillMaxWidth()
                .background(
                  Brush.horizontalGradient(
                    colors = listOf(
                      Color(0xFF0A1D66),
                      Color(0xFF0052D4),
                      Color(0xFF0B8CF5),
                      Color(0xFF7C3AED)
                    )
                  )
                )
            ) {
              Canvas(modifier = Modifier.matchParentSize()) {
                val w = size.width
                val h = size.height
                val headerWave = Path().apply {
                  moveTo(0f, h * 0.58f)
                  cubicTo(w * 0.34f, h * 0.92f, w * 0.68f, h * 0.25f, w, h * 0.52f)
                  lineTo(w, h)
                  lineTo(0f, h)
                  close()
                }
                drawPath(
                  path = headerWave,
                  brush = Brush.horizontalGradient(
                    colors = listOf(
                      Color(0xFF38BDF8).copy(alpha = 0.24f),
                      Color(0xFF60A5FA).copy(alpha = 0.16f),
                      Color(0xFFC084FC).copy(alpha = 0.32f)
                    )
                  )
                )
              }

              Column(
                modifier = Modifier
                  .fillMaxWidth()
                  .padding(horizontal = 12.dp, vertical = 12.dp)
              ) {
                Row(
                  modifier = Modifier.fillMaxWidth(),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically
                ) {
                  Surface(
                    color = Color(0xFF0B4CC9).copy(alpha = 0.72f),
                    shape = RoundedCornerShape(8.dp),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.35f))
                  ) {
                    Text(
                      text = badgeText,
                      color = Color.White,
                      fontSize = 9.5.sp,
                      fontWeight = FontWeight.ExtraBold,
                      letterSpacing = 0.5.sp,
                      modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                  }

                  IconButton(
                    onClick = onDismiss,
                    modifier = Modifier
                      .size(30.dp)
                      .clip(CircleShape)
                      .background(Color.White.copy(alpha = 0.18f))
                  ) {
                    Icon(
                      imageVector = Icons.Default.Close,
                      contentDescription = "Close Form",
                      tint = Color.White,
                      modifier = Modifier.size(16.dp)
                    )
                  }
                }

                Spacer(modifier = Modifier.height(6.dp))
                Row(
                  modifier = Modifier.fillMaxWidth(),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically
                ) {
                  Text(
                    text = title,
                    color = Color.White,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.ExtraBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                  )
                  Icon(
                    imageVector = Icons.Default.DirectionsCar,
                    contentDescription = null,
                    tint = Color.White.copy(alpha = 0.32f),
                    modifier = Modifier.size(26.dp)
                  )
                }
              }
            }

            // Scrollable Unified Single-Form Content
            Box(
              modifier = Modifier
                .weight(1f, fill = true)
                .fillMaxWidth()
                .background(
                  Brush.verticalGradient(
                    colors = listOf(
                      Color(0xFFEEF3FF),
                      Color(0xFFE7EFFD),
                      Color(0xFFF3EEFF)
                    )
                  )
                )
            ) {
              Column(
                modifier = Modifier
                  .fillMaxWidth()
                  .verticalScroll(rememberScrollState())
                  .padding(horizontal = 10.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
              ) {
                content()
              }
            }

            HorizontalDivider(color = CardBorder)

            // Sticky Action Footer — Buttons Stacked Up and Down
            Box(
              modifier = Modifier
                .fillMaxWidth()
                .background(
                  Brush.verticalGradient(
                    colors = listOf(
                      Color(0xFFF8FAFF),
                      Color(0xFFEDF2FF)
                    )
                  )
                )
            ) {
              Column(
                modifier = Modifier
                  .fillMaxWidth()
                  .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
              ) {
                Button(
                  onClick = onConfirm,
                  colors = ButtonDefaults.buttonColors(containerColor = primaryButtonColor),
                  shape = RoundedCornerShape(10.dp),
                  contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                  modifier = Modifier
                    .fillMaxWidth()
                    .testTag("modal_confirm_submit_button")
                ) {
                  Text(
                    text = primaryButtonText,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color.White,
                    fontSize = 12.sp
                  )
                }

                if (onClearFields != null) {
                  OutlinedButton(
                    onClick = onClearFields,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, Color(0xFFBFD6F6)),
                    colors = ButtonDefaults.outlinedButtonColors(containerColor = Color.White),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                    modifier = Modifier.fillMaxWidth()
                  ) {
                    Text("Clear Fields", color = SidebarActiveBlue, fontWeight = FontWeight.ExtraBold, fontSize = 11.5.sp)
                  }
                }

                OutlinedButton(
                  onClick = onDismiss,
                  shape = RoundedCornerShape(10.dp),
                  border = BorderStroke(1.dp, Color(0xFFC2D4F2)),
                  colors = ButtonDefaults.outlinedButtonColors(containerColor = Color.White),
                  contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                  modifier = Modifier.fillMaxWidth()
                ) {
                  Text("Cancel", color = TextPrimaryDark, fontWeight = FontWeight.ExtraBold, fontSize = 11.5.sp)
                }
              }
            }
          }
    }
  }
}

@Composable
private fun UnifiedFormContainer(
  content: @Composable ColumnScope.() -> Unit,
) {
  Column(
    modifier = Modifier
      .fillMaxWidth()
      .clip(RoundedCornerShape(14.dp))
      .background(CardSurface)
      .border(1.dp, CardBorder, RoundedCornerShape(14.dp))
      .padding(12.dp),
    verticalArrangement = Arrangement.spacedBy(8.dp)
  ) {
    content()
  }
}

@Composable
private fun FormFieldInput(
  value: String,
  onValueChange: (String) -> Unit,
  label: String,
  placeholder: String,
  icon: ImageVector,
  modifier: Modifier = Modifier,
  isNumeric: Boolean = false,
  singleLine: Boolean = true,
) {
  OutlinedTextField(
    value = value,
    onValueChange = { next ->
      if (isNumeric) {
        onValueChange(next.filter { ch -> ch.isDigit() })
      } else {
        onValueChange(next)
      }
    },
    label = { Text(label, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis) },
    placeholder = { Text(placeholder, fontSize = 11.sp, color = TextSecondarySlate.copy(alpha = 0.65f), maxLines = 1, overflow = TextOverflow.Ellipsis) },
    leadingIcon = {
      Icon(
        imageVector = icon,
        contentDescription = null,
        tint = SidebarActiveBlue,
        modifier = Modifier.size(16.dp)
      )
    },
    singleLine = singleLine,
    keyboardOptions = KeyboardOptions(
      keyboardType = if (isNumeric) KeyboardType.Number else KeyboardType.Text
    ),
    shape = RoundedCornerShape(10.dp),
    colors = OutlinedTextFieldDefaults.colors(
      focusedBorderColor = SidebarActiveBlue,
      unfocusedBorderColor = Color(0xFFCBD9F3),
      focusedContainerColor = Color.White,
      unfocusedContainerColor = Color(0xFFF6F9FF)
    ),
    modifier = modifier
  )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun FormSelectDropdown(
  selectedValue: String,
  options: List<String>,
  onValueSelected: (String) -> Unit,
  label: String,
  icon: ImageVector,
  modifier: Modifier = Modifier,
  testTagName: String = "",
) {
  var expanded by remember { mutableStateOf(false) }

  ExposedDropdownMenuBox(
    expanded = expanded,
    onExpandedChange = { expanded = !expanded },
    modifier = modifier
  ) {
    OutlinedTextField(
      value = selectedValue,
      onValueChange = {},
      readOnly = true,
      singleLine = true,
      label = { Text(label, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis) },
      leadingIcon = {
        Icon(
          imageVector = icon,
          contentDescription = null,
          tint = SidebarActiveBlue,
          modifier = Modifier.size(16.dp)
        )
      },
      trailingIcon = {
        ExposedDropdownMenuDefaults.TrailingIcon(expanded = expanded)
      },
      shape = RoundedCornerShape(10.dp),
      colors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = SidebarActiveBlue,
        unfocusedBorderColor = Color(0xFFCBD9F3),
        focusedContainerColor = Color.White,
        unfocusedContainerColor = Color(0xFFF6F9FF)
      ),
      modifier = Modifier
        .menuAnchor(MenuAnchorType.PrimaryNotEditable)
        .fillMaxWidth()
        .then(if (testTagName.isNotBlank()) Modifier.testTag(testTagName) else Modifier)
    )

    ExposedDropdownMenu(
      expanded = expanded,
      onDismissRequest = { expanded = false },
      containerColor = Color.White
    ) {
      options.forEach { option ->
        DropdownMenuItem(
          text = {
            Text(
              text = option,
              fontSize = 12.sp,
              fontWeight = if (option == selectedValue) FontWeight.ExtraBold else FontWeight.Bold,
              color = if (option == selectedValue) SidebarActiveBlue else TextPrimaryDark
            )
          },
          onClick = {
            onValueSelected(option)
            expanded = false
          }
        )
      }
    }
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun FormCalendarDateField(
  dateValue: String,
  onDateChange: (String) -> Unit,
  label: String = "Date (DD-MM-YYYY)",
  modifier: Modifier = Modifier,
) {
  var showCalendarDialog by remember { mutableStateOf(false) }

  Box(modifier = modifier) {
    OutlinedTextField(
      value = dateValue,
      onValueChange = { onDateChange(it) },
      label = { Text(label, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis) },
      placeholder = { Text("DD-MM-YYYY", fontSize = 11.sp, color = TextSecondarySlate.copy(alpha = 0.65f)) },
      leadingIcon = {
        IconButton(
          onClick = { showCalendarDialog = true },
          modifier = Modifier.size(24.dp)
        ) {
          Icon(
            imageVector = Icons.Default.CalendarMonth,
            contentDescription = "Open Calendar",
            tint = SidebarActiveBlue,
            modifier = Modifier.size(16.dp)
          )
        }
      },
      singleLine = true,
      shape = RoundedCornerShape(10.dp),
      colors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = SidebarActiveBlue,
        unfocusedBorderColor = Color(0xFFCBD9F3),
        focusedContainerColor = Color.White,
        unfocusedContainerColor = Color(0xFFF6F9FF)
      ),
      modifier = Modifier
        .fillMaxWidth()
        .testTag("calendar_date_input_field")
    )
  }

  if (showCalendarDialog) {
    val initialMillis = remember(dateValue) {
      runCatching {
        val sdf = SimpleDateFormat("dd-MM-yyyy", Locale.US).apply {
          timeZone = TimeZone.getTimeZone("UTC")
        }
        sdf.parse(formatToDdMmYyyy(dateValue))?.time
      }.getOrNull() ?: System.currentTimeMillis()
    }
    val datePickerState = rememberDatePickerState(initialSelectedDateMillis = initialMillis)

    DatePickerDialog(
      onDismissRequest = { showCalendarDialog = false },
      confirmButton = {
        Button(
          onClick = {
            val selectedMillis = datePickerState.selectedDateMillis
            if (selectedMillis != null) {
              val sdf = SimpleDateFormat("dd-MM-yyyy", Locale.US).apply {
                timeZone = TimeZone.getTimeZone("UTC")
              }
              onDateChange(sdf.format(Date(selectedMillis)))
            }
            showCalendarDialog = false
          },
          colors = ButtonDefaults.buttonColors(containerColor = SidebarActiveBlue)
        ) {
          Text("Select Date", color = Color.White, fontWeight = FontWeight.Bold)
        }
      },
      dismissButton = {
        TextButton(onClick = { showCalendarDialog = false }) {
          Text("Cancel", color = TextSecondarySlate, fontWeight = FontWeight.Bold)
        }
      }
    ) {
      DatePicker(state = datePickerState)
    }
  }
}

@Composable
fun NewBookingDialog(
  defaultDate: String,
  initialBooking: Booking? = null,
  isInvoiceForm: Boolean = false,
  availableDrivers: List<Driver> = emptyList(),
  availableVehicles: List<Vehicle> = emptyList(),
  availableCustomers: List<Customer> = emptyList(),
  defaultGstPercent: Int = 0,
  onSelectSection: ((CrmSection) -> Unit)? = null,
  onDismiss: () -> Unit,
  onConfirm: (
    customerName: String,
    companyName: String,
    customerAddress: String,
    customerPhone: String,
    pickup: String,
    drop: String,
    tripPackage: String,
    category: String,
    vehicleModel: String,
    vehicleNumber: String,
    driverName: String,
    driverPhone: String,
    tripStatus: String,
    paymentStatus: String,
    paymentChannel: String,
    baseAmount: Long,
    tollCharges: Long,
    parkingCharges: Long,
    gstAmount: Long,
    expenseAmount: Long,
    distanceKm: Long,
    tripDate: String,
  ) -> Unit,
) {
  val isEditMode = initialBooking != null
  val normalizedDefaultDate = formatToDdMmYyyy(defaultDate)

  var customerName by remember(initialBooking) { mutableStateOf(initialBooking?.customerName ?: "") }
  var companyName by remember(initialBooking) { mutableStateOf(initialBooking?.companyName ?: "") }
  var customerAddress by remember(initialBooking) { mutableStateOf(initialBooking?.customerAddress ?: "") }
  var customerPhone by remember(initialBooking) { mutableStateOf(initialBooking?.customerPhone ?: "") }
  var pickup by remember(initialBooking) { mutableStateOf(initialBooking?.pickupLocation ?: "") }
  var drop by remember(initialBooking) { mutableStateOf(initialBooking?.dropLocation ?: "") }
  var tripPackage by remember(initialBooking) {
    mutableStateOf(initialBooking?.tripPackage?.ifBlank { "Only Drop" } ?: "Only Drop")
  }
  var category by remember(initialBooking) {
    mutableStateOf(normalizeFleetCategory(initialBooking?.vehicleCategory))
  }
  var vehicleModel by remember(initialBooking) { mutableStateOf(initialBooking?.vehicleModel ?: "") }
  var vehicleNumber by remember(initialBooking) { mutableStateOf(initialBooking?.vehicleNumber ?: "") }
  var driverName by remember(initialBooking) { mutableStateOf(initialBooking?.driverName ?: "") }
  var driverPhone by remember(initialBooking) { mutableStateOf(initialBooking?.driverPhone ?: "") }
  val tripStatus = initialBooking?.tripStatus ?: "Active"
  var paymentStatus by remember(initialBooking) { mutableStateOf(initialBooking?.paymentStatus ?: "Paid") }
  var paymentChannel by remember(initialBooking) { mutableStateOf(initialBooking?.paymentChannel ?: "UPI") }
  var baseAmountText by remember(initialBooking) {
    mutableStateOf(if (initialBooking != null && initialBooking.baseAmount > 0L) initialBooking.baseAmount.toString() else "")
  }
  var tollChargesText by remember(initialBooking) {
    mutableStateOf(if (initialBooking != null && initialBooking.tollCharges > 0L) initialBooking.tollCharges.toString() else "")
  }
  var parkingChargesText by remember(initialBooking) {
    mutableStateOf(if (initialBooking != null && initialBooking.parkingCharges > 0L) initialBooking.parkingCharges.toString() else "")
  }
  var includeOptionalGst by remember(initialBooking) {
    mutableStateOf((initialBooking?.gstAmount ?: 0L) > 0L)
  }
  var selectedGstSlab by remember(initialBooking, defaultGstPercent) {
    val inferredSlab = if (initialBooking != null && initialBooking.baseAmount > 0L && initialBooking.gstAmount > 0L) {
      ((initialBooking.gstAmount * 100L) / initialBooking.baseAmount).toInt()
    } else if (defaultGstPercent > 0) {
      defaultGstPercent
    } else {
      5
    }
    mutableStateOf(if (inferredSlab in listOf(5, 12, 18)) inferredSlab else 5)
  }
  var distanceText by remember(initialBooking) {
    mutableStateOf(if (initialBooking != null && initialBooking.distanceKm > 0L) initialBooking.distanceKm.toString() else "")
  }
  var tripDate by remember(initialBooking) {
    val raw = initialBooking?.tripDate?.ifBlank { normalizedDefaultDate } ?: normalizedDefaultDate
    mutableStateOf(formatToDdMmYyyy(raw))
  }

  val liveBase = baseAmountText.toLongOrNull() ?: 0L
  val liveToll = tollChargesText.toLongOrNull() ?: 0L
  val liveParking = parkingChargesText.toLongOrNull() ?: 0L
  val liveGst = if (includeOptionalGst) (liveBase * selectedGstSlab) / 100L else 0L
  val liveTotal = liveBase + liveToll + liveParking + liveGst

  CrmFormModalShell(
    badgeText = when {
      isInvoiceForm && isEditMode -> "EDIT INVOICE DETAILS"
      isInvoiceForm -> "NEW INVOICE GENERATION"
      isEditMode -> "UPDATE BOOKING DETAILS"
      else -> "BOOKING ENTRY FORM"
    },
    badgeBg = KpiGreenBg,
    badgeFg = NewBookingGreen,
    title = when {
      isInvoiceForm && isEditMode -> "Edit Invoice Details"
      isInvoiceForm -> "Generate New Invoice"
      isEditMode -> "Edit Booking Details"
      else -> "New Booking Form"
    },
    subtitle = if (isInvoiceForm) "Complete all invoice details in one form." else "Complete all booking details in one form.",
    primaryButtonText = when {
      isInvoiceForm -> "Save Invoice & PDF"
      isEditMode -> "Update Booking"
      else -> "Save Booking & PDF"
    },
    primaryButtonColor = NewBookingGreen,
    activeSection = if (isInvoiceForm) CrmSection.INVOICES_BILLING else CrmSection.BOOKING_HISTORY,
    driverCount = availableDrivers.size,
    onSelectSection = onSelectSection,
    onClearFields = {
      customerName = ""
      companyName = ""
      customerAddress = ""
      customerPhone = ""
      pickup = ""
      drop = ""
      tripPackage = "Only Drop"
      category = "Sedan"
      vehicleModel = ""
      vehicleNumber = ""
      driverName = ""
      driverPhone = ""
      baseAmountText = ""
      tollChargesText = ""
      parkingChargesText = ""
      includeOptionalGst = false
      distanceText = ""
    },
    onDismiss = onDismiss,
    onConfirm = {
      val resolvedBase = baseAmountText.toLongOrNull() ?: 0L
      val resolvedToll = tollChargesText.toLongOrNull() ?: 0L
      val resolvedParking = parkingChargesText.toLongOrNull() ?: 0L
      val resolvedGst = if (includeOptionalGst) (resolvedBase * selectedGstSlab) / 100L else 0L
      onConfirm(
        customerName.trim(),
        companyName.trim(),
        customerAddress.trim(),
        customerPhone.trim(),
        pickup.trim(),
        drop.trim(),
        tripPackage,
        category,
        vehicleModel.trim(),
        vehicleNumber.trim(),
        driverName.trim(),
        driverPhone.trim(),
        tripStatus,
        paymentStatus,
        paymentChannel,
        resolvedBase,
        resolvedToll,
        resolvedParking,
        resolvedGst,
        initialBooking?.expenseAmount ?: 0L,
        distanceText.toLongOrNull() ?: 0L,
        formatToDdMmYyyy(tripDate.ifBlank { normalizedDefaultDate })
      )
      onDismiss()
    }
  ) {
    UnifiedFormContainer {
      if (availableCustomers.isNotEmpty()) {
        val customerOptions = listOf("Enter New Customer") + availableCustomers.map { "${it.name} (${it.phone})" }
        var selectedCustomerLabel by remember { mutableStateOf("Enter New Customer") }
        FormSelectDropdown(
          selectedValue = selectedCustomerLabel,
          options = customerOptions,
          onValueSelected = { label ->
            selectedCustomerLabel = label
            val matched = availableCustomers.firstOrNull { "${it.name} (${it.phone})" == label }
            if (matched != null) {
              customerName = matched.name
              customerPhone = matched.phone
              customerAddress = matched.address
              companyName = matched.companyName.ifBlank { matched.address }
            }
          },
          label = "Select Saved Customer",
          icon = Icons.Default.Person,
          modifier = Modifier.fillMaxWidth()
        )
      }

      FormFieldInput(
        value = customerName,
        onValueChange = { customerName = it },
        label = "Customer Name",
        placeholder = "Enter customer name",
        icon = Icons.Default.Person,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = companyName,
        onValueChange = { companyName = it },
        label = "Company Name",
        placeholder = "Enter company name",
        icon = Icons.Default.Business,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = customerAddress,
        onValueChange = { customerAddress = it },
        label = "Customer Address",
        placeholder = "Enter customer address",
        icon = Icons.Default.LocationOn,
        modifier = Modifier.fillMaxWidth().testTag("booking_customer_address_input")
      )
      FormFieldInput(
        value = customerPhone,
        onValueChange = { customerPhone = it },
        label = "Contact Mobile",
        placeholder = "Enter mobile number",
        icon = Icons.Default.Phone,
        modifier = Modifier.fillMaxWidth()
      )
      FormCalendarDateField(
        dateValue = tripDate,
        onDateChange = { tripDate = it },
        label = "Date (DD-MM-YYYY)",
        modifier = Modifier.fillMaxWidth()
      )
      HorizontalDivider(color = CardBorder.copy(alpha = 0.65f), modifier = Modifier.padding(vertical = 2.dp))
      FormFieldInput(
        value = pickup,
        onValueChange = { pickup = it },
        label = "Pickup Location",
        placeholder = "Enter pickup location",
        icon = Icons.Default.LocationOn,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = drop,
        onValueChange = { drop = it },
        label = "Drop Location",
        placeholder = "Enter drop location",
        icon = Icons.Default.Route,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = distanceText,
        onValueChange = { distanceText = it },
        label = "Distance (km)",
        placeholder = "Enter distance in km",
        icon = Icons.Default.Speed,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormSelectDropdown(
        selectedValue = category,
        options = VEHICLE_CATEGORIES,
        onValueSelected = { category = it },
        label = "Fleet Category",
        icon = Icons.Default.DirectionsCar,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "select_fleet_category"
      )
      FormSelectDropdown(
        selectedValue = tripPackage,
        options = TRIP_DETAIL_PACKAGES,
        onValueSelected = { tripPackage = it },
        label = "Trip Details",
        icon = Icons.Default.Route,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "select_trip_details"
      )
      HorizontalDivider(color = CardBorder.copy(alpha = 0.65f), modifier = Modifier.padding(vertical = 2.dp))
      if (availableVehicles.isNotEmpty()) {
        val vehicleOptions = listOf("Custom Vehicle Entry") + availableVehicles.map { "${it.modelName} (${it.registrationNumber})" }
        var selectedVehicleOption by remember { mutableStateOf("Custom Vehicle Entry") }
        FormSelectDropdown(
          selectedValue = selectedVehicleOption,
          options = vehicleOptions,
          onValueSelected = { selected ->
            selectedVehicleOption = selected
            val matched = availableVehicles.firstOrNull { "${it.modelName} (${it.registrationNumber})" == selected }
            if (matched != null) {
              vehicleModel = matched.modelName
              vehicleNumber = matched.registrationNumber
              category = normalizeFleetCategory(matched.category)
            }
          },
          label = "Select Saved Fleet Vehicle",
          icon = Icons.Default.DirectionsCar,
          modifier = Modifier.fillMaxWidth()
        )
      }

      FormFieldInput(
        value = vehicleModel,
        onValueChange = { vehicleModel = it },
        label = "Vehicle Model",
        placeholder = "e.g. Swift Dzire / Innova Crysta",
        icon = Icons.Default.DirectionsCar,
        modifier = Modifier.fillMaxWidth().testTag("booking_vehicle_model_input")
      )
      FormFieldInput(
        value = vehicleNumber,
        onValueChange = { vehicleNumber = it.uppercase() },
        label = "Vehicle Number",
        placeholder = "e.g. AP39Y8820",
        icon = Icons.Default.DirectionsCar,
        modifier = Modifier.fillMaxWidth()
      )

      if (availableDrivers.isNotEmpty()) {
        val driverOptions = listOf("Custom Driver Entry") + availableDrivers.map { "${it.name} (${it.phone})" }
        var selectedDriverOption by remember { mutableStateOf("Custom Driver Entry") }
        FormSelectDropdown(
          selectedValue = selectedDriverOption,
          options = driverOptions,
          onValueSelected = { selected ->
            selectedDriverOption = selected
            val matched = availableDrivers.firstOrNull { "${it.name} (${it.phone})" == selected }
            if (matched != null) {
              driverName = matched.name
              driverPhone = matched.phone
            }
          },
          label = "Select Saved Driver",
          icon = Icons.Default.Badge,
          modifier = Modifier.fillMaxWidth()
        )
      }

      FormFieldInput(
        value = driverName,
        onValueChange = { driverName = it },
        label = "Driver Name",
        placeholder = "Enter driver name",
        icon = Icons.Default.Badge,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = driverPhone,
        onValueChange = { driverPhone = it },
        label = "Driver Mobile",
        placeholder = "Enter driver phone",
        icon = Icons.Default.Phone,
        modifier = Modifier.fillMaxWidth()
      )
      HorizontalDivider(color = CardBorder.copy(alpha = 0.65f), modifier = Modifier.padding(vertical = 2.dp))
      FormFieldInput(
        value = baseAmountText,
        onValueChange = { baseAmountText = it },
        label = "Base Fare (₹)",
        placeholder = "Enter base fare",
        icon = Icons.Default.CurrencyRupee,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = tollChargesText,
        onValueChange = { tollChargesText = it },
        label = "Toll / FASTag Charges (₹)",
        placeholder = "0",
        icon = Icons.Default.Route,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = parkingChargesText,
        onValueChange = { parkingChargesText = it },
        label = "Parking Charges (₹)",
        placeholder = "0",
        icon = Icons.Default.LocationOn,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )

      // GST Select Tabs Stacked Up and Down
      Column(
        modifier = Modifier
          .fillMaxWidth()
          .clip(RoundedCornerShape(10.dp))
          .background(CanvasBackground)
          .border(1.dp, CardBorder, RoundedCornerShape(10.dp))
          .padding(horizontal = 8.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
      ) {
        Text(
          text = "GST Select Tabs",
          fontSize = 11.sp,
          fontWeight = FontWeight.ExtraBold,
          color = SidebarActiveBlue
        )
        FilterChip(
          selected = !includeOptionalGst,
          onClick = { includeOptionalGst = false },
          label = { Text("0% GST (No GST)", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold) },
          colors = FilterChipDefaults.filterChipColors(
            selectedContainerColor = SidebarActiveBlue,
            selectedLabelColor = Color.White
          ),
          modifier = Modifier.fillMaxWidth()
        )
        listOf(5, 12, 18).forEach { slab ->
          FilterChip(
            selected = includeOptionalGst && selectedGstSlab == slab,
            onClick = {
              includeOptionalGst = true
              selectedGstSlab = slab
            },
            label = { Text("$slab% GST Slab", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold) },
            colors = FilterChipDefaults.filterChipColors(
              selectedContainerColor = SidebarActiveBlue,
              selectedLabelColor = Color.White
            ),
            modifier = Modifier.fillMaxWidth()
          )
        }
      }

      FormSelectDropdown(
        selectedValue = paymentStatus,
        options = PAYMENT_STATUSES,
        onValueSelected = { paymentStatus = it },
        label = "Payment Status",
        icon = Icons.Default.ReceiptLong,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "select_payment_status"
      )

      FormSelectDropdown(
        selectedValue = paymentChannel,
        options = PAYMENT_CHANNELS,
        onValueSelected = { paymentChannel = it },
        label = "Select Payment Channel",
        icon = Icons.Default.Payment,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "select_payment_channel"
      )

      // Live Invoice Breakdown Preview Card (Stacked Up and Down)
      Surface(
        color = KpiGreenBg,
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, KpiGreenIcon.copy(alpha = 0.3f)),
        modifier = Modifier.fillMaxWidth()
      ) {
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 10.dp, vertical = 8.dp),
          verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
          Text(
            text = "Base: ${formatInr(liveBase)} • Toll: ${formatInr(liveToll)} • Park: ${formatInr(liveParking)}",
            fontSize = 11.sp,
            color = TextPrimaryDark
          )
          Text(
            text = if (includeOptionalGst) "GST ($selectedGstSlab%): ${formatInr(liveGst)}" else "GST: ₹0 (0%)",
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            color = KpiGreenIcon
          )
          Text(
            text = "TOTAL: ${formatInr(liveTotal)}",
            fontSize = 15.sp,
            fontWeight = FontWeight.ExtraBold,
            color = TextPrimaryDark
          )
        }
      }
    }
  }
}

@Composable
fun AddDriverDialog(
  initialDriver: Driver? = null,
  availableVehicles: List<Vehicle> = emptyList(),
  onSelectSection: ((CrmSection) -> Unit)? = null,
  onDismiss: () -> Unit,
  onConfirm: (
    name: String,
    phone: String,
    address: String,
    licenseNumber: String,
    aadharNumber: String,
    selfiePhotoUri: String,
    documentsUploaded: String,
    assignedVehicle: String,
    vehicleCategory: String,
    status: String,
    tripsCompleted: Long,
    earningsTotal: Long,
  ) -> Unit,
) {
  val isEditMode = initialDriver != null
  var name by remember(initialDriver) { mutableStateOf(initialDriver?.name ?: "") }
  var phone by remember(initialDriver) { mutableStateOf(initialDriver?.phone ?: "") }
  var address by remember(initialDriver) { mutableStateOf(initialDriver?.address ?: "") }
  var license by remember(initialDriver) { mutableStateOf(initialDriver?.licenseNumber ?: "") }
  var aadharNumber by remember(initialDriver) { mutableStateOf(initialDriver?.aadharNumber ?: "") }
  var selfiePhotoUri by remember(initialDriver) { mutableStateOf(initialDriver?.selfiePhotoUri ?: "") }
  var documentsUploaded by remember(initialDriver) { mutableStateOf(initialDriver?.documentsUploaded ?: "") }
  var vehicle by remember(initialDriver) { mutableStateOf(initialDriver?.assignedVehicle ?: "") }
  var category by remember(initialDriver) {
    mutableStateOf(normalizeFleetCategory(initialDriver?.vehicleCategory))
  }
  var status by remember(initialDriver) { mutableStateOf(initialDriver?.status ?: "Available") }
  var tripsText by remember(initialDriver) {
    mutableStateOf(if (initialDriver != null && initialDriver.tripsCompleted > 0L) initialDriver.tripsCompleted.toString() else "0")
  }
  var earningsText by remember(initialDriver) {
    mutableStateOf(if (initialDriver != null && initialDriver.earningsTotal > 0L) initialDriver.earningsTotal.toString() else "0")
  }

  val selfiePhotoPickerLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.PickVisualMedia()
  ) { uri ->
    if (uri != null) {
      selfiePhotoUri = "Selfie Photo Uploaded (${uri.lastPathSegment ?: "photo.jpg"})"
    }
  }

  val selfieCameraLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.TakePicturePreview()
  ) { bitmap ->
    if (bitmap != null) {
      selfiePhotoUri = "Driver Selfie Captured (${bitmap.width}x${bitmap.height})"
    }
  }

  val licenseDocLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.OpenDocument()
  ) { uri ->
    if (uri != null) {
      val item = "DL Document (${uri.lastPathSegment ?: "license.pdf"})"
      documentsUploaded = listOf(documentsUploaded, item).filter { it.isNotBlank() }.joinToString(", ")
    }
  }

  val aadharDocLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.OpenDocument()
  ) { uri ->
    if (uri != null) {
      val item = "Aadhar Document (${uri.lastPathSegment ?: "aadhar.pdf"})"
      documentsUploaded = listOf(documentsUploaded, item).filter { it.isNotBlank() }.joinToString(", ")
    }
  }

  val otherDocLauncher = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.OpenDocument()
  ) { uri ->
    if (uri != null) {
      val item = "Driver Document (${uri.lastPathSegment ?: "document.pdf"})"
      documentsUploaded = listOf(documentsUploaded, item).filter { it.isNotBlank() }.joinToString(", ")
    }
  }

  CrmFormModalShell(
    badgeText = if (isEditMode) "UPDATE DRIVER RECORD" else "DRIVER FORM",
    badgeBg = KpiPurpleBg,
    badgeFg = KpiPurpleIcon,
    title = if (isEditMode) "Edit Driver Details" else "Add Driver Details",
    subtitle = "Complete all driver details in one form.",
    primaryButtonText = if (isEditMode) "Update Driver" else "Save Driver",
    primaryButtonColor = SidebarActiveBlue,
    activeSection = CrmSection.DRIVER_ROSTER,
    onSelectSection = onSelectSection,
    onClearFields = {
      name = ""
      phone = ""
      address = ""
      license = ""
      aadharNumber = ""
      selfiePhotoUri = ""
      documentsUploaded = ""
      vehicle = ""
      category = "Sedan"
      tripsText = "0"
      earningsText = "0"
    },
    onDismiss = onDismiss,
    onConfirm = {
      onConfirm(
        name.trim(),
        phone.trim(),
        address.trim(),
        license.trim(),
        aadharNumber.trim(),
        selfiePhotoUri.trim(),
        documentsUploaded.trim(),
        vehicle.trim(),
        category,
        status,
        tripsText.toLongOrNull() ?: 0L,
        earningsText.toLongOrNull() ?: 0L
      )
      onDismiss()
    }
  ) {
    UnifiedFormContainer {
      FormFieldInput(
        value = name,
        onValueChange = { name = it },
        label = "Driver Name",
        placeholder = "Enter driver full name",
        icon = Icons.Default.Person,
        modifier = Modifier.fillMaxWidth().testTag("driver_name_input")
      )
      FormFieldInput(
        value = phone,
        onValueChange = { phone = it },
        label = "Driver Phone",
        placeholder = "Enter phone number",
        icon = Icons.Default.Phone,
        modifier = Modifier.fillMaxWidth().testTag("driver_phone_input")
      )
      FormFieldInput(
        value = license,
        onValueChange = { license = it.uppercase() },
        label = "Driving License No.",
        placeholder = "Enter DL number",
        icon = Icons.Default.Badge,
        modifier = Modifier.fillMaxWidth().testTag("driver_license_input")
      )
      FormFieldInput(
        value = aadharNumber,
        onValueChange = { aadharNumber = it },
        label = "Aadhar Card No.",
        placeholder = "Enter 12-digit Aadhar number",
        icon = Icons.Default.Badge,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth().testTag("driver_aadhar_input")
      )
      FormFieldInput(
        value = address,
        onValueChange = { address = it },
        label = "Driver Residential Address",
        placeholder = "Enter residential address",
        icon = Icons.Default.LocationOn,
        singleLine = false,
        modifier = Modifier.fillMaxWidth().testTag("driver_address_input")
      )
      HorizontalDivider(color = CardBorder.copy(alpha = 0.65f), modifier = Modifier.padding(vertical = 2.dp))
      Button(
        onClick = {
          selfiePhotoPickerLauncher.launch(
            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
          )
        },
        colors = ButtonDefaults.buttonColors(containerColor = SidebarActiveBlue),
        shape = RoundedCornerShape(10.dp),
        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 9.dp),
        modifier = Modifier.fillMaxWidth().testTag("upload_driver_selfie_button")
      ) {
        Icon(Icons.Default.CameraAlt, contentDescription = null, modifier = Modifier.size(15.dp))
        Spacer(modifier = Modifier.width(6.dp))
        Text("Upload Selfie from Gallery", fontWeight = FontWeight.Bold, fontSize = 11.5.sp)
      }

      OutlinedButton(
        onClick = { selfieCameraLauncher.launch(null) },
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, SidebarActiveBlue),
        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 9.dp),
        modifier = Modifier.fillMaxWidth().testTag("capture_driver_selfie_button")
      ) {
        Icon(Icons.Default.CameraAlt, contentDescription = null, tint = SidebarActiveBlue, modifier = Modifier.size(15.dp))
        Spacer(modifier = Modifier.width(6.dp))
        Text("Capture Camera Selfie", color = SidebarActiveBlue, fontWeight = FontWeight.Bold, fontSize = 11.5.sp)
      }

      OutlinedButton(
        onClick = { licenseDocLauncher.launch(arrayOf("application/pdf", "image/*")) },
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, KpiTealIcon),
        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 9.dp),
        modifier = Modifier.fillMaxWidth().testTag("upload_driver_dl_doc_button")
      ) {
        Icon(Icons.Default.UploadFile, contentDescription = null, tint = KpiTealIcon, modifier = Modifier.size(15.dp))
        Spacer(modifier = Modifier.width(6.dp))
        Text("Upload Driving License (DL)", color = KpiTealIcon, fontWeight = FontWeight.Bold, fontSize = 11.5.sp)
      }

      OutlinedButton(
        onClick = { aadharDocLauncher.launch(arrayOf("application/pdf", "image/*")) },
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, KpiTealIcon),
        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 9.dp),
        modifier = Modifier.fillMaxWidth().testTag("upload_driver_aadhar_doc_button")
      ) {
        Icon(Icons.Default.UploadFile, contentDescription = null, tint = KpiTealIcon, modifier = Modifier.size(15.dp))
        Spacer(modifier = Modifier.width(6.dp))
        Text("Upload Aadhar Document", color = KpiTealIcon, fontWeight = FontWeight.Bold, fontSize = 11.5.sp)
      }

      OutlinedButton(
        onClick = { otherDocLauncher.launch(arrayOf("application/pdf", "image/*")) },
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, KpiTealIcon),
        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 9.dp),
        modifier = Modifier.fillMaxWidth().testTag("upload_driver_other_doc_button")
      ) {
        Icon(Icons.Default.UploadFile, contentDescription = null, tint = KpiTealIcon, modifier = Modifier.size(15.dp))
        Spacer(modifier = Modifier.width(6.dp))
        Text("Upload Badge / Other Document", color = KpiTealIcon, fontWeight = FontWeight.Bold, fontSize = 11.5.sp)
      }

      FormFieldInput(
        value = selfiePhotoUri,
        onValueChange = { selfiePhotoUri = it },
        label = "Selfie Status",
        placeholder = "Selfie status",
        icon = Icons.Default.CameraAlt,
        modifier = Modifier.fillMaxWidth()
      )

      FormFieldInput(
        value = documentsUploaded,
        onValueChange = { documentsUploaded = it },
        label = "Uploaded Driver Documents Summary",
        placeholder = "Uploaded DL, Aadhar, or Badge files appear here",
        icon = Icons.Default.UploadFile,
        singleLine = false,
        modifier = Modifier.fillMaxWidth()
      )
      HorizontalDivider(color = CardBorder.copy(alpha = 0.65f), modifier = Modifier.padding(vertical = 2.dp))
      if (availableVehicles.isNotEmpty()) {
        val vehicleOptions = listOf("Custom Vehicle Entry") + availableVehicles.map { "${it.modelName} (${it.registrationNumber})" }
        var selectedVehicleOption by remember { mutableStateOf("Custom Vehicle Entry") }
        FormSelectDropdown(
          selectedValue = selectedVehicleOption,
          options = vehicleOptions,
          onValueSelected = { selected ->
            selectedVehicleOption = selected
            val matched = availableVehicles.firstOrNull { "${it.modelName} (${it.registrationNumber})" == selected }
            if (matched != null) {
              vehicle = "${matched.modelName} (${matched.registrationNumber})"
              category = normalizeFleetCategory(matched.category)
            }
          },
          label = "Select Saved Fleet Vehicle",
          icon = Icons.Default.DirectionsCar,
          modifier = Modifier.fillMaxWidth()
        )
      }

      FormFieldInput(
        value = vehicle,
        onValueChange = { vehicle = it },
        label = "Assigned Vehicle",
        placeholder = "Enter vehicle make & plate",
        icon = Icons.Default.DirectionsCar,
        modifier = Modifier.fillMaxWidth()
      )
      FormSelectDropdown(
        selectedValue = category,
        options = VEHICLE_CATEGORIES,
        onValueSelected = { category = it },
        label = "Fleet Category",
        icon = Icons.Default.DirectionsCar,
        modifier = Modifier.fillMaxWidth()
      )
      FormSelectDropdown(
        selectedValue = status,
        options = DRIVER_STATUSES,
        onValueSelected = { status = it },
        label = "Duty Status",
        icon = Icons.Default.Badge,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = tripsText,
        onValueChange = { tripsText = it },
        label = "Completed Trips",
        placeholder = "0",
        icon = Icons.Default.Route,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = earningsText,
        onValueChange = { earningsText = it },
        label = "Total Driver Earnings / Bata (₹)",
        placeholder = "0",
        icon = Icons.Default.CurrencyRupee,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
    }
  }
}

/**
 * FORM 1: Vehicle Details & Vehicle Documents (Stacked Up and Down).
 */
@Composable
fun AddVehicleDetailsDialog(
  initialVehicle: Vehicle? = null,
  onSelectSection: ((CrmSection) -> Unit)? = null,
  onDismiss: () -> Unit,
  onConfirm: (
    registrationNumber: String,
    modelName: String,
    manufacturingYear: String,
    category: String,
    status: String,
    maintenanceCost: Long,
    serviceDate: String,
    nextServiceDate: String,
    serviceKilometers: Long,
    presentRunningKilometers: Long,
    nextServiceKilometers: Long,
    partsChanged: String,
    insuranceDetails: String,
    insuranceExpiryDate: String,
    fitnessDetails: String,
    fitnessExpiryDate: String,
    pollutionDetails: String,
    pollutionExpiryDate: String,
    serviceNotes: String,
  ) -> Unit,
) {
  val isEditMode = initialVehicle != null

  var model by remember(initialVehicle) { mutableStateOf(initialVehicle?.modelName ?: "") }
  var regNo by remember(initialVehicle) { mutableStateOf(initialVehicle?.registrationNumber ?: "") }
  var manufacturingYear by remember(initialVehicle) {
    mutableStateOf(initialVehicle?.manufacturingYear ?: "")
  }
  var category by remember(initialVehicle) {
    mutableStateOf(normalizeFleetCategory(initialVehicle?.category))
  }
  val status = initialVehicle?.status ?: "Available"

  var insuranceDetails by remember(initialVehicle) { mutableStateOf(initialVehicle?.insuranceDetails ?: "") }
  var insuranceExpiryDate by remember(initialVehicle) {
    mutableStateOf(formatToDdMmYyyy(initialVehicle?.insuranceExpiryDate ?: ""))
  }
  var fitnessDetails by remember(initialVehicle) { mutableStateOf(initialVehicle?.fitnessDetails ?: "") }
  var fitnessExpiryDate by remember(initialVehicle) {
    mutableStateOf(formatToDdMmYyyy(initialVehicle?.fitnessExpiryDate ?: ""))
  }
  var pollutionDetails by remember(initialVehicle) { mutableStateOf(initialVehicle?.pollutionDetails ?: "") }
  var pollutionExpiryDate by remember(initialVehicle) {
    mutableStateOf(formatToDdMmYyyy(initialVehicle?.pollutionExpiryDate ?: ""))
  }

  CrmFormModalShell(
    badgeText = if (isEditMode) "UPDATE VEHICLE & DOCUMENTS" else "VEHICLE DETAILS & DOCUMENTS FORM",
    badgeBg = KpiOrangeBg,
    badgeFg = KpiOrangeIcon,
    title = if (isEditMode) "Edit Vehicle & Documents" else "Add Vehicle & Documents",
    subtitle = "Complete all vehicle details in one form.",
    primaryButtonText = if (isEditMode) "Update Vehicle" else "Save Vehicle",
    primaryButtonColor = SidebarActiveBlue,
    activeSection = CrmSection.VEHICLES_MAINTENANCE,
    onSelectSection = onSelectSection,
    onClearFields = {
      model = ""
      regNo = ""
      manufacturingYear = ""
      category = "Sedan"
      insuranceDetails = ""
      insuranceExpiryDate = ""
      fitnessDetails = ""
      fitnessExpiryDate = ""
      pollutionDetails = ""
      pollutionExpiryDate = ""
    },
    onDismiss = onDismiss,
    onConfirm = {
      onConfirm(
        regNo.trim(),
        model.trim(),
        manufacturingYear.trim(),
        category,
        status,
        initialVehicle?.maintenanceCost ?: 0L,
        initialVehicle?.serviceDate ?: "",
        initialVehicle?.nextServiceDate ?: "",
        initialVehicle?.serviceKilometers ?: 0L,
        initialVehicle?.presentRunningKilometers ?: 0L,
        initialVehicle?.nextServiceKilometers ?: 0L,
        initialVehicle?.partsChanged ?: "",
        insuranceDetails.trim(),
        formatToDdMmYyyy(insuranceExpiryDate),
        fitnessDetails.trim(),
        formatToDdMmYyyy(fitnessExpiryDate),
        pollutionDetails.trim(),
        formatToDdMmYyyy(pollutionExpiryDate),
        initialVehicle?.serviceNotes ?: ""
      )
      onDismiss()
    }
  ) {
    UnifiedFormContainer {
      FormFieldInput(
        value = model,
        onValueChange = { model = it },
        label = "Vehicle Make & Model",
        placeholder = "e.g. Swift Dzire / Innova Crysta",
        icon = Icons.Default.DirectionsCar,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = regNo,
        onValueChange = { regNo = it.uppercase() },
        label = "Registration Plate",
        placeholder = "e.g. AP39Y8820",
        icon = Icons.Default.Badge,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = manufacturingYear,
        onValueChange = { manufacturingYear = it },
        label = "Manufacturing Year",
        placeholder = "e.g. 2024",
        icon = Icons.Default.CalendarMonth,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormSelectDropdown(
        selectedValue = category,
        options = VEHICLE_CATEGORIES,
        onValueSelected = { category = it },
        label = "Fleet Category",
        icon = Icons.Default.DirectionsCar,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "vehicle_select_fleet_category"
      )
      HorizontalDivider(color = CardBorder.copy(alpha = 0.65f), modifier = Modifier.padding(vertical = 2.dp))
      FormFieldInput(
        value = insuranceDetails,
        onValueChange = { insuranceDetails = it },
        label = "Insurance Policy Details",
        placeholder = "Enter insurance company / policy number",
        icon = Icons.Default.ReceiptLong,
        modifier = Modifier.fillMaxWidth()
      )
      FormCalendarDateField(
        dateValue = insuranceExpiryDate,
        onDateChange = { insuranceExpiryDate = it },
        label = "Insurance Expiry Date (DD-MM-YYYY)",
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = fitnessDetails,
        onValueChange = { fitnessDetails = it },
        label = "Fitness Certificate (FC) Details",
        placeholder = "Enter fitness certificate details",
        icon = Icons.Default.Badge,
        modifier = Modifier.fillMaxWidth()
      )
      FormCalendarDateField(
        dateValue = fitnessExpiryDate,
        onDateChange = { fitnessExpiryDate = it },
        label = "Fitness Expiry Date (DD-MM-YYYY)",
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = pollutionDetails,
        onValueChange = { pollutionDetails = it },
        label = "Pollution (PUC) Details",
        placeholder = "Enter PUC certificate details",
        icon = Icons.Default.Build,
        modifier = Modifier.fillMaxWidth()
      )
      FormCalendarDateField(
        dateValue = pollutionExpiryDate,
        onDateChange = { pollutionExpiryDate = it },
        label = "Pollution Expiry Date (DD-MM-YYYY)",
        modifier = Modifier.fillMaxWidth()
      )
    }
  }
}

/**
 * FORM 2: Separate Vehicle Maintenance Form (Stacked Up and Down, Next Service Note at End).
 */
@Composable
fun AddVehicleMaintenanceDialog(
  initialVehicle: Vehicle? = null,
  availableVehicles: List<Vehicle> = emptyList(),
  onSelectSection: ((CrmSection) -> Unit)? = null,
  onDismiss: () -> Unit,
  onConfirm: (
    targetVehicle: Vehicle?,
    registrationNumber: String,
    modelName: String,
    manufacturingYear: String,
    category: String,
    status: String,
    maintenanceCost: Long,
    serviceDate: String,
    nextServiceDate: String,
    serviceKilometers: Long,
    presentRunningKilometers: Long,
    nextServiceKilometers: Long,
    partsChanged: String,
    insuranceDetails: String,
    insuranceExpiryDate: String,
    fitnessDetails: String,
    fitnessExpiryDate: String,
    pollutionDetails: String,
    pollutionExpiryDate: String,
    serviceNotes: String,
  ) -> Unit,
) {
  var selectedVehicle by remember(initialVehicle) {
    mutableStateOf(initialVehicle ?: availableVehicles.firstOrNull())
  }

  var model by remember(selectedVehicle) { mutableStateOf(selectedVehicle?.modelName ?: "") }
  var regNo by remember(selectedVehicle) { mutableStateOf(selectedVehicle?.registrationNumber ?: "") }

  var presentRunningKmText by remember(selectedVehicle) {
    mutableStateOf(
      if (selectedVehicle != null && selectedVehicle!!.presentRunningKilometers > 0L)
        selectedVehicle!!.presentRunningKilometers.toString()
      else ""
    )
  }
  var serviceDate by remember(selectedVehicle) {
    mutableStateOf(formatToDdMmYyyy(selectedVehicle?.serviceDate ?: ""))
  }
  var serviceKmText by remember(selectedVehicle) {
    mutableStateOf(
      if (selectedVehicle != null && selectedVehicle!!.serviceKilometers > 0L)
        selectedVehicle!!.serviceKilometers.toString()
      else ""
    )
  }
  var nextServiceDate by remember(selectedVehicle) {
    mutableStateOf(formatToDdMmYyyy(selectedVehicle?.nextServiceDate ?: ""))
  }
  var nextServiceKmText by remember(selectedVehicle) {
    mutableStateOf(
      if (selectedVehicle != null && selectedVehicle!!.nextServiceKilometers > 0L)
        selectedVehicle!!.nextServiceKilometers.toString()
      else ""
    )
  }
  var partsChanged by remember(selectedVehicle) {
    mutableStateOf(selectedVehicle?.partsChanged ?: "")
  }
  var costText by remember(selectedVehicle) {
    mutableStateOf(
      if (selectedVehicle != null && selectedVehicle!!.maintenanceCost > 0L)
        selectedVehicle!!.maintenanceCost.toString()
      else ""
    )
  }
  var notes by remember(selectedVehicle) { mutableStateOf(selectedVehicle?.serviceNotes ?: "") }

  CrmFormModalShell(
    badgeText = "VEHICLE MAINTENANCE FORM",
    badgeBg = KpiBlueBg,
    badgeFg = SidebarActiveBlue,
    title = if (selectedVehicle != null) "Edit Vehicle Maintenance" else "Add Vehicle Maintenance",
    subtitle = "Complete all maintenance details in one form.",
    primaryButtonText = "Save Maintenance",
    primaryButtonColor = SidebarActiveBlue,
    activeSection = CrmSection.VEHICLES_MAINTENANCE,
    onSelectSection = onSelectSection,
    onClearFields = {
      presentRunningKmText = ""
      serviceDate = ""
      serviceKmText = ""
      nextServiceDate = ""
      nextServiceKmText = ""
      partsChanged = ""
      costText = ""
      notes = ""
    },
    onDismiss = onDismiss,
    onConfirm = {
      val baseVehicle = selectedVehicle
      onConfirm(
        baseVehicle,
        regNo.trim(),
        model.trim(),
        baseVehicle?.manufacturingYear ?: "",
        normalizeFleetCategory(baseVehicle?.category),
        baseVehicle?.status ?: "Available",
        costText.toLongOrNull() ?: 0L,
        formatToDdMmYyyy(serviceDate),
        formatToDdMmYyyy(nextServiceDate),
        serviceKmText.toLongOrNull() ?: 0L,
        presentRunningKmText.toLongOrNull() ?: 0L,
        nextServiceKmText.toLongOrNull() ?: 0L,
        partsChanged.trim(),
        baseVehicle?.insuranceDetails ?: "",
        baseVehicle?.insuranceExpiryDate ?: "",
        baseVehicle?.fitnessDetails ?: "",
        baseVehicle?.fitnessExpiryDate ?: "",
        baseVehicle?.pollutionDetails ?: "",
        baseVehicle?.pollutionExpiryDate ?: "",
        notes.trim()
      )
      onDismiss()
    }
  ) {
    UnifiedFormContainer {
      if (initialVehicle == null && availableVehicles.isNotEmpty()) {
        val vehicleOptions = availableVehicles.map { "${it.modelName} (${it.registrationNumber})" }
        val currentLabel = selectedVehicle?.let { "${it.modelName} (${it.registrationNumber})" } ?: vehicleOptions.first()
        FormSelectDropdown(
          selectedValue = currentLabel,
          options = vehicleOptions,
          onValueSelected = { label ->
            val match = availableVehicles.firstOrNull { "${it.modelName} (${it.registrationNumber})" == label }
            if (match != null) {
              selectedVehicle = match
            }
          },
          label = "Select Saved Vehicle for Maintenance",
          icon = Icons.Default.DirectionsCar,
          modifier = Modifier.fillMaxWidth()
        )
      }

      FormFieldInput(
        value = model,
        onValueChange = { model = it },
        label = "Vehicle Make & Model",
        placeholder = "Enter vehicle make and model",
        icon = Icons.Default.DirectionsCar,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = regNo,
        onValueChange = { regNo = it.uppercase() },
        label = "Registration Plate",
        placeholder = "Enter registration number",
        icon = Icons.Default.Badge,
        modifier = Modifier.fillMaxWidth()
      )
      HorizontalDivider(color = CardBorder.copy(alpha = 0.65f), modifier = Modifier.padding(vertical = 2.dp))
      FormFieldInput(
        value = presentRunningKmText,
        onValueChange = { presentRunningKmText = it },
        label = "Present Running Odometer KM",
        placeholder = "Enter current odometer km",
        icon = Icons.Default.Speed,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormCalendarDateField(
        dateValue = serviceDate,
        onDateChange = { serviceDate = it },
        label = "Present Service Date (DD-MM-YYYY)",
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = serviceKmText,
        onValueChange = { serviceKmText = it },
        label = "Present Service KM",
        placeholder = "Enter service odometer km",
        icon = Icons.Default.Speed,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormCalendarDateField(
        dateValue = nextServiceDate,
        onDateChange = { nextServiceDate = it },
        label = "Next Service Date (DD-MM-YYYY)",
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = nextServiceKmText,
        onValueChange = { nextServiceKmText = it },
        label = "Next Service KM",
        placeholder = "Enter next due service km",
        icon = Icons.Default.Speed,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = costText,
        onValueChange = { costText = it },
        label = "Maintenance / Service Cost (₹)",
        placeholder = "Enter maintenance cost",
        icon = Icons.Default.CurrencyRupee,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = partsChanged,
        onValueChange = {
          partsChanged = it
          notes = it
        },
        label = "Next Service Note",
        placeholder = "Enter next service note",
        icon = Icons.Default.Build,
        singleLine = false,
        modifier = Modifier.fillMaxWidth().testTag("next_service_note_input")
      )
    }
  }
}

@Composable
fun AddLeadDialog(
  initialLead: Lead? = null,
  onSelectSection: ((CrmSection) -> Unit)? = null,
  onDismiss: () -> Unit,
  onConfirm: (
    clientName: String,
    clientPhone: String,
    customerAddress: String,
    clientEmail: String,
    pickupLocation: String,
    dropLocation: String,
    routeSummary: String,
    travelDateTime: String,
    tripType: String,
    preferredCategory: String,
    quotedAmount: Long,
    source: String,
    status: String,
    priority: String,
    passengersCount: Long,
    tripNotes: String,
    referrerName: String,
    referrerPhone: String,
    referrerOrganization: String,
    referralCommission: String,
    commissionStatus: String,
    referenceNotes: String,
  ) -> Unit,
) {
  val isEditMode = initialLead != null
  val defaultTravelDateTime = remember {
    val sdf = SimpleDateFormat("dd-MM-yyyy", Locale.US)
    "${sdf.format(Date())} 09:00 AM"
  }

  var name by remember(initialLead) { mutableStateOf(initialLead?.clientName ?: "") }
  var phone by remember(initialLead) { mutableStateOf(initialLead?.clientPhone ?: "") }
  var customerAddress by remember(initialLead) { mutableStateOf(initialLead?.customerAddress ?: "") }
  var clientEmail by remember(initialLead) { mutableStateOf(initialLead?.clientEmail ?: "") }
  var pickupLocation by remember(initialLead) {
    mutableStateOf(
      initialLead?.pickupLocation?.ifBlank {
        initialLead.routeSummary.substringBefore(" to ").trim()
      } ?: ""
    )
  }
  var dropLocation by remember(initialLead) {
    mutableStateOf(
      initialLead?.dropLocation?.ifBlank {
        if (initialLead.routeSummary.contains(" to ")) {
          initialLead.routeSummary.substringAfter(" to ").trim()
        } else ""
      } ?: ""
    )
  }
  var travelDateTime by remember(initialLead) {
    mutableStateOf(initialLead?.travelDateTime?.ifBlank { defaultTravelDateTime } ?: defaultTravelDateTime)
  }
  var tripType by remember(initialLead) {
    mutableStateOf(initialLead?.tripType?.ifBlank { "One-Way Cab" } ?: "One-Way Cab")
  }
  var vehiclePref by remember(initialLead) {
    mutableStateOf(normalizeLeadVehiclePref(initialLead?.preferredCategory))
  }
  var quoteText by remember(initialLead) {
    mutableStateOf(if (initialLead != null && initialLead.quotedAmount > 0L) initialLead.quotedAmount.toString() else "")
  }
  var status by remember(initialLead) { mutableStateOf(normalizeLeadStatus(initialLead?.status)) }
  var priority by remember(initialLead) { mutableStateOf(initialLead?.priority?.ifBlank { "Medium" } ?: "Medium") }
  var passengersText by remember(initialLead) {
    mutableStateOf(if (initialLead != null && initialLead.passengersCount > 0L) initialLead.passengersCount.toString() else "1")
  }
  var tripNotes by remember(initialLead) { mutableStateOf(initialLead?.tripNotes ?: "") }

  var source by remember(initialLead) { mutableStateOf(normalizeLeadSource(initialLead?.source)) }
  var referrerName by remember(initialLead) { mutableStateOf(initialLead?.referrerName ?: "") }
  var referrerPhone by remember(initialLead) { mutableStateOf(initialLead?.referrerPhone ?: "") }
  var referrerOrganization by remember(initialLead) { mutableStateOf(initialLead?.referrerOrganization ?: "") }
  var referralCommission by remember(initialLead) { mutableStateOf(initialLead?.referralCommission ?: "") }
  var commissionStatus by remember(initialLead) {
    mutableStateOf(initialLead?.commissionStatus?.ifBlank { "None (No Commission)" } ?: "None (No Commission)")
  }
  var referenceNotes by remember(initialLead) { mutableStateOf(initialLead?.referenceNotes ?: "") }

  CrmFormModalShell(
    badgeText = if (isEditMode) "UPDATE CUSTOMER LEAD ENTRY" else "NEW CUSTOMER LEAD ENTRY",
    badgeBg = KpiBlueBg,
    badgeFg = KpiBlueIcon,
    title = if (isEditMode) "Edit Customer Lead Entry" else "New Customer Lead Entry",
    subtitle = "Fill customer details and attribution reference up and down.",
    primaryButtonText = if (isEditMode) "Update Lead Entry" else "Save Lead Entry",
    primaryButtonColor = SidebarActiveBlue,
    activeSection = CrmSection.LEADS,
    onSelectSection = onSelectSection,
    onClearFields = {
      name = ""
      phone = ""
      customerAddress = ""
      clientEmail = ""
      pickupLocation = ""
      dropLocation = ""
      travelDateTime = defaultTravelDateTime
      tripType = "One-Way Cab"
      vehiclePref = LEAD_VEHICLE_PREFERENCES.first()
      quoteText = ""
      status = LEAD_STATUSES.first()
      priority = "Medium"
      passengersText = "1"
      tripNotes = ""
      source = LEAD_SOURCES.first()
      referrerName = ""
      referrerPhone = ""
      referrerOrganization = ""
      referralCommission = ""
      commissionStatus = COMMISSION_STATUSES.first()
      referenceNotes = ""
    },
    onDismiss = onDismiss,
    onConfirm = {
      val cleanPickup = pickupLocation.trim()
      val cleanDrop = dropLocation.trim()
      val combinedRoute = when {
        cleanPickup.isNotBlank() && cleanDrop.isNotBlank() -> "$cleanPickup to $cleanDrop"
        cleanPickup.isNotBlank() -> cleanPickup
        else -> cleanDrop
      }
      onConfirm(
        name.trim(),
        phone.trim(),
        customerAddress.trim(),
        clientEmail.trim(),
        cleanPickup,
        cleanDrop,
        combinedRoute,
        travelDateTime.trim(),
        tripType,
        vehiclePref,
        quoteText.toLongOrNull() ?: 0L,
        source,
        status,
        priority,
        passengersText.toLongOrNull()?.coerceAtLeast(1L) ?: 1L,
        tripNotes.trim(),
        referrerName.trim(),
        referrerPhone.trim(),
        referrerOrganization.trim(),
        referralCommission.trim(),
        commissionStatus,
        referenceNotes.trim()
      )
      onDismiss()
    }
  ) {
    UnifiedFormContainer {
      // Section Header Tab (Up & Down) — Lead Information
      Surface(
        color = Color(0xFFECF3FF),
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, Color(0xFFBFD6F6)),
        modifier = Modifier.fillMaxWidth()
      ) {
        Text(
          text = "Lead Information",
          color = SidebarActiveBlue,
          fontSize = 12.sp,
          fontWeight = FontWeight.ExtraBold,
          modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
        )
      }

      FormFieldInput(
        value = name,
        onValueChange = { name = it },
        label = "Customer / Lead Name *",
        placeholder = "e.g. Ramesh Kumar",
        icon = Icons.Default.Person,
        modifier = Modifier.fillMaxWidth().testTag("lead_name_input")
      )
      FormFieldInput(
        value = phone,
        onValueChange = { phone = it },
        label = "Mobile / WhatsApp Number *",
        placeholder = "e.g. +91 98480 12345",
        icon = Icons.Default.Phone,
        modifier = Modifier.fillMaxWidth().testTag("lead_phone_input")
      )
      FormFieldInput(
        value = customerAddress,
        onValueChange = { customerAddress = it },
        label = "Customer Address",
        placeholder = "e.g. MG Road, Vijayawada",
        icon = Icons.Default.LocationOn,
        modifier = Modifier.fillMaxWidth().testTag("lead_customer_address_input")
      )
      FormFieldInput(
        value = clientEmail,
        onValueChange = { clientEmail = it },
        label = "Email Address (Optional)",
        placeholder = "e.g. ramesh@example.com",
        icon = Icons.Default.Email,
        modifier = Modifier.fillMaxWidth().testTag("lead_email_input")
      )

      FormSelectDropdown(
        selectedValue = tripType,
        options = LEAD_TRIP_TYPES,
        onValueSelected = { tripType = it },
        label = "Service / Trip Type",
        icon = Icons.Default.Route,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "lead_select_trip_details"
      )
      FormSelectDropdown(
        selectedValue = vehiclePref,
        options = LEAD_VEHICLE_PREFERENCES,
        onValueSelected = { vehiclePref = it },
        label = "Vehicle Preference",
        icon = Icons.Default.DirectionsCar,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "lead_select_vehicle_pref"
      )
      FormFieldInput(
        value = quoteText,
        onValueChange = { quoteText = it },
        label = "Estimated / Quoted Fare (₹)",
        placeholder = "e.g. 3500",
        icon = Icons.Default.CurrencyRupee,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth().testTag("lead_quote_input")
      )

      FormFieldInput(
        value = pickupLocation,
        onValueChange = { pickupLocation = it },
        label = "Pickup Location / City *",
        placeholder = "e.g. Benz Circle, Vijayawada",
        icon = Icons.Default.LocationOn,
        modifier = Modifier.fillMaxWidth().testTag("lead_pickup_input")
      )
      FormFieldInput(
        value = dropLocation,
        onValueChange = { dropLocation = it },
        label = "Drop-off Destination *",
        placeholder = "e.g. Hyderabad Airport (RGIA)",
        icon = Icons.Default.Route,
        modifier = Modifier.fillMaxWidth().testTag("lead_drop_input")
      )
      FormCalendarDateField(
        dateValue = travelDateTime,
        onDateChange = { travelDateTime = it },
        label = "Travel Date & Time *",
        modifier = Modifier.fillMaxWidth()
      )

      FormSelectDropdown(
        selectedValue = status,
        options = LEAD_STATUSES,
        onValueSelected = { status = it },
        label = "Lead Status",
        icon = Icons.Default.ReceiptLong,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "lead_select_status"
      )
      FormSelectDropdown(
        selectedValue = priority,
        options = LEAD_PRIORITIES,
        onValueSelected = { priority = it },
        label = "Priority Level",
        icon = Icons.Default.Badge,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "lead_select_priority"
      )
      FormFieldInput(
        value = passengersText,
        onValueChange = { passengersText = it },
        label = "Passengers Count",
        placeholder = "1",
        icon = Icons.Default.Person,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth().testTag("lead_passengers_input")
      )
      FormFieldInput(
        value = tripNotes,
        onValueChange = { tripNotes = it },
        label = "Customer Requirements & Trip Notes",
        placeholder = "e.g. AC cab, luggage assistance needed, morning 5 AM pickup...",
        icon = Icons.Default.ReceiptLong,
        singleLine = false,
        modifier = Modifier.fillMaxWidth().testTag("lead_trip_notes_input")
      )

      HorizontalDivider(color = CardBorder.copy(alpha = 0.75f), modifier = Modifier.padding(vertical = 4.dp))

      // Section Header Tab (Up & Down) — Reference & Referral Details
      Surface(
        color = Color(0xFFECF3FF),
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, Color(0xFFBFD6F6)),
        modifier = Modifier.fillMaxWidth()
      ) {
        Text(
          text = "Reference & Referral Details",
          color = SidebarActiveBlue,
          fontSize = 12.sp,
          fontWeight = FontWeight.ExtraBold,
          modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
        )
      }

      FormSelectDropdown(
        selectedValue = source,
        options = LEAD_SOURCES,
        onValueSelected = { source = it },
        label = "Referral / Lead Source *",
        icon = Icons.Default.Business,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "lead_select_source"
      )
      FormFieldInput(
        value = referrerName,
        onValueChange = { referrerName = it },
        label = "Referrer / Agent Full Name",
        placeholder = "e.g. K. Ramesh (Driver) / Hotel Gateway",
        icon = Icons.Default.Person,
        modifier = Modifier.fillMaxWidth().testTag("lead_referrer_name_input")
      )
      FormFieldInput(
        value = referrerPhone,
        onValueChange = { referrerPhone = it },
        label = "Referrer Contact Number",
        placeholder = "e.g. +91 98481 12233",
        icon = Icons.Default.Phone,
        modifier = Modifier.fillMaxWidth().testTag("lead_referrer_phone_input")
      )
      FormFieldInput(
        value = referrerOrganization,
        onValueChange = { referrerOrganization = it },
        label = "Referrer Organization / Hotel / Agency",
        placeholder = "e.g. The Gateway Hotel MG Road",
        icon = Icons.Default.Business,
        modifier = Modifier.fillMaxWidth().testTag("lead_referrer_org_input")
      )
      FormFieldInput(
        value = referralCommission,
        onValueChange = { referralCommission = it },
        label = "Referral Commission / Incentive",
        placeholder = "e.g. ₹300 or 5%",
        icon = Icons.Default.CurrencyRupee,
        modifier = Modifier.fillMaxWidth().testTag("lead_commission_input")
      )
      FormSelectDropdown(
        selectedValue = commissionStatus,
        options = COMMISSION_STATUSES,
        onValueSelected = { commissionStatus = it },
        label = "Commission Status",
        icon = Icons.Default.ReceiptLong,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "lead_select_commission_status"
      )
      FormFieldInput(
        value = referenceNotes,
        onValueChange = { referenceNotes = it },
        label = "Reference Notes & Relationship Details",
        placeholder = "e.g. Referred by regular corporate customer. Promised ₹300 incentive on trip completion...",
        icon = Icons.Default.ReceiptLong,
        singleLine = false,
        modifier = Modifier.fillMaxWidth().testTag("lead_reference_notes_input")
      )
    }
  }
}

@Composable
fun AddCustomerDialog(
  initialCustomer: Customer? = null,
  onSelectSection: ((CrmSection) -> Unit)? = null,
  onDismiss: () -> Unit,
  onConfirm: (
    name: String,
    address: String,
    phone: String,
    email: String,
    companyName: String,
    gstin: String,
    totalBookings: Long,
    totalBilled: Long,
    pendingBalance: Long,
  ) -> Unit,
) {
  val isEditMode = initialCustomer != null
  var customerName by remember(initialCustomer) { mutableStateOf(initialCustomer?.name ?: "") }
  var address by remember(initialCustomer) {
    mutableStateOf(
      initialCustomer?.address?.ifBlank { initialCustomer.companyName } ?: ""
    )
  }
  var phone by remember(initialCustomer) { mutableStateOf(initialCustomer?.phone ?: "") }
  var bookingsCountText by remember(initialCustomer) {
    mutableStateOf(if (initialCustomer != null) initialCustomer.totalBookings.toString() else "1")
  }

  CrmFormModalShell(
    badgeText = if (isEditMode) "UPDATE CUSTOMER DATA" else "CUSTOMER DATA ENTRY",
    badgeBg = KpiTealBg,
    badgeFg = KpiTealIcon,
    title = if (isEditMode) "Edit Customer Details" else "Add Customer Details",
    subtitle = "Complete all customer details in one form.",
    primaryButtonText = if (isEditMode) "Update Customer" else "Save Customer",
    primaryButtonColor = SidebarActiveBlue,
    activeSection = CrmSection.CUSTOMERS_ACCOUNTS,
    onSelectSection = onSelectSection,
    onClearFields = {
      customerName = ""
      address = ""
      phone = ""
      bookingsCountText = "1"
    },
    onDismiss = onDismiss,
    onConfirm = {
      val cleanName = customerName.trim()
      val cleanAddress = address.trim()
      onConfirm(
        cleanName,
        cleanAddress,
        phone.trim(),
        initialCustomer?.email ?: "",
        initialCustomer?.companyName?.ifBlank { cleanAddress } ?: cleanAddress,
        initialCustomer?.gstin ?: "",
        bookingsCountText.toLongOrNull() ?: 1L,
        initialCustomer?.totalBilled ?: 0L,
        initialCustomer?.pendingBalance ?: 0L
      )
      onDismiss()
    }
  ) {
    UnifiedFormContainer {
      FormFieldInput(
        value = customerName,
        onValueChange = { customerName = it },
        label = "Customer Name",
        placeholder = "Enter customer name",
        icon = Icons.Default.Person,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = phone,
        onValueChange = { phone = it },
        label = "Mobile Number",
        placeholder = "Enter mobile number",
        icon = Icons.Default.Phone,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = address,
        onValueChange = { address = it },
        label = "Customer / Company Address",
        placeholder = "Enter customer address",
        icon = Icons.Default.LocationOn,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = bookingsCountText,
        onValueChange = { bookingsCountText = it },
        label = "Total Trips",
        placeholder = "1",
        icon = Icons.Default.Route,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
    }
  }
}

@Composable
fun TripExpenseEntryDialog(
  booking: Booking,
  onSelectSection: ((CrmSection) -> Unit)? = null,
  onDismiss: () -> Unit,
  onConfirm: (newTotalExpense: Long, newDistanceKm: Long) -> Unit,
) {
  val initialFuel = (booking.expenseAmount * 55L) / 100L
  val initialToll = (booking.expenseAmount * 20L) / 100L
  val initialBata = (booking.expenseAmount * 15L) / 100L
  val initialPermit = (booking.expenseAmount - initialFuel - initialToll - initialBata).coerceAtLeast(0L)

  var fuelText by remember(booking) { mutableStateOf(initialFuel.toString()) }
  var tollText by remember(booking) { mutableStateOf(initialToll.toString()) }
  var driverBataText by remember(booking) { mutableStateOf(initialBata.toString()) }
  var permitParkingText by remember(booking) { mutableStateOf(initialPermit.toString()) }
  var odometerKmText by remember(booking) { mutableStateOf(booking.distanceKm.toString()) }
  var expenseDate by remember(booking) { mutableStateOf(formatToDdMmYyyy(booking.tripDate)) }

  val totalExpense = (fuelText.toLongOrNull() ?: 0L) +
    (tollText.toLongOrNull() ?: 0L) +
    (driverBataText.toLongOrNull() ?: 0L) +
    (permitParkingText.toLongOrNull() ?: 0L)
  val netProfit = booking.totalAmount - totalExpense - booking.gstAmount

  CrmFormModalShell(
    badgeText = "TRIP EXPENSE & ODOMETER LOG",
    badgeBg = KpiOrangeBg,
    badgeFg = KpiOrangeIcon,
    title = "Update Trip Expenses",
    subtitle = "${booking.customerName} • ${booking.pickupLocation} → ${booking.dropLocation}",
    primaryButtonText = "Save Expenses",
    primaryButtonColor = NewBookingGreen,
    activeSection = CrmSection.TRIP_EXPENSES,
    onSelectSection = onSelectSection,
    onClearFields = {
      fuelText = "0"
      tollText = "0"
      driverBataText = "0"
      permitParkingText = "0"
    },
    onDismiss = onDismiss,
    onConfirm = {
      onConfirm(
        totalExpense,
        odometerKmText.toLongOrNull() ?: booking.distanceKm
      )
      onDismiss()
    }
  ) {
    UnifiedFormContainer {
      FormCalendarDateField(
        dateValue = expenseDate,
        onDateChange = { expenseDate = it },
        label = "Expense Date (DD-MM-YYYY)",
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = odometerKmText,
        onValueChange = { odometerKmText = it },
        label = "Odometer Distance (km)",
        placeholder = "0",
        icon = Icons.Default.Speed,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = fuelText,
        onValueChange = { fuelText = it },
        label = "Diesel / Fuel Expense (₹)",
        placeholder = "0",
        icon = Icons.Default.LocalGasStation,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = tollText,
        onValueChange = { tollText = it },
        label = "FASTag / Toll Expense (₹)",
        placeholder = "0",
        icon = Icons.Default.Route,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = driverBataText,
        onValueChange = { driverBataText = it },
        label = "Driver Bata / Allowance (₹)",
        placeholder = "0",
        icon = Icons.Default.Badge,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      FormFieldInput(
        value = permitParkingText,
        onValueChange = { permitParkingText = it },
        label = "Permit & Parking Expense (₹)",
        placeholder = "0",
        icon = Icons.Default.ReceiptLong,
        isNumeric = true,
        modifier = Modifier.fillMaxWidth()
      )
      HorizontalDivider(color = CardBorder.copy(alpha = 0.65f), modifier = Modifier.padding(vertical = 2.dp))
      Surface(
        color = KpiGreenBg,
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, KpiGreenIcon.copy(alpha = 0.35f)),
        modifier = Modifier.fillMaxWidth()
      ) {
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 10.dp),
          verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
          Text("Total Billed: ${formatInr(booking.totalAmount)}", fontSize = 11.5.sp, color = TextPrimaryDark)
          Text("Total Trip Expenses: ${formatInr(totalExpense)}", fontSize = 11.5.sp, color = KpiOrangeIcon, fontWeight = FontWeight.Bold)
          Text("NET PROFIT: ${formatInr(netProfit)}", fontSize = 15.sp, fontWeight = FontWeight.ExtraBold, color = KpiGreenIcon)
        }
      }
    }
  }
}

private val PAYMENT_CATEGORY_OPTIONS = listOf(
  "EMI Payment",
  "Salaries",
  "Rent",
  "Maintenance",
  "Advance",
  "Food & Beverages",
  "Other"
)
private val PAYMENT_STATUS_OPTIONS = listOf("Paid", "Pending")
private val PAYMENT_CHANNEL_OPTIONS = listOf("UPI", "Cash", "Bank Transfer", "Card", "Cheque")

@Composable
fun AddPaymentDialog(
  initialPayment: PaymentRecord? = null,
  defaultDate: String = "",
  onSelectSection: ((CrmSection) -> Unit)? = null,
  onDismiss: () -> Unit,
  onConfirm: (
    paymentCategory: String,
    paymentNotes: String,
    amount: Long,
    paidTo: String,
    recipientPhone: String,
    paymentChannel: String,
    paymentStatus: String,
    paymentDate: String,
    referenceNumber: String,
  ) -> Unit,
) {
  var paidTo by remember(initialPayment) { mutableStateOf(initialPayment?.paidTo ?: "") }
  var recipientPhone by remember(initialPayment) { mutableStateOf(initialPayment?.recipientPhone ?: "") }
  var paymentCategory by remember(initialPayment) {
    mutableStateOf(
      PAYMENT_CATEGORY_OPTIONS.firstOrNull {
        it.equals(initialPayment?.paymentCategory, ignoreCase = true)
      } ?: "EMI Payment"
    )
  }
  var paymentNotes by remember(initialPayment) { mutableStateOf(initialPayment?.paymentNotes ?: "") }
  var amountText by remember(initialPayment) {
    mutableStateOf(if ((initialPayment?.amount ?: 0L) > 0L) initialPayment!!.amount.toString() else "")
  }
  var paymentChannel by remember(initialPayment) {
    mutableStateOf(
      PAYMENT_CHANNEL_OPTIONS.firstOrNull {
        it.equals(initialPayment?.paymentChannel, ignoreCase = true)
      } ?: "UPI"
    )
  }
  var paymentStatus by remember(initialPayment) {
    mutableStateOf(
      if (initialPayment?.paymentStatus.equals("Pending", ignoreCase = true)) "Pending" else "Paid"
    )
  }
  var paymentDate by remember(initialPayment) {
    mutableStateOf(formatToDdMmYyyy(initialPayment?.paymentDate?.ifBlank { defaultDate } ?: defaultDate))
  }
  var referenceNumber by remember(initialPayment) { mutableStateOf(initialPayment?.referenceNumber ?: "") }

  val parsedAmount = amountText.toLongOrNull()?.coerceAtLeast(0L) ?: 0L

  CrmFormModalShell(
    badgeText = "PAYMENTS ENTRY FORM",
    badgeBg = KpiGreenBg,
    badgeFg = KpiGreenIcon,
    title = if (initialPayment != null) "Edit Payment" else "Add New Payment",
    subtitle = "Enter Recipient Name & Phone Number, then select payment type and payment notes.",
    primaryButtonText = if (initialPayment != null) "Update Payment" else "Save Payment",
    primaryButtonColor = NewBookingGreen,
    activeSection = CrmSection.PAYMENTS,
    onSelectSection = onSelectSection,
    onClearFields = {
      paidTo = ""
      recipientPhone = ""
      paymentCategory = "EMI Payment"
      paymentNotes = ""
      amountText = ""
      paymentChannel = "UPI"
      paymentStatus = "Paid"
      referenceNumber = ""
    },
    onDismiss = onDismiss,
    onConfirm = {
      onConfirm(
        paymentCategory,
        paymentNotes,
        parsedAmount,
        paidTo,
        recipientPhone,
        paymentChannel,
        paymentStatus,
        paymentDate,
        referenceNumber
      )
      onDismiss()
    }
  ) {
    UnifiedFormContainer {
      // Starting of the form: Recipient Name & Phone Number
      FormFieldInput(
        value = paidTo,
        onValueChange = { paidTo = it },
        label = "Recipient Name",
        placeholder = "e.g., Bank / Staff / Landlord / Vendor",
        icon = Icons.Default.Person,
        modifier = Modifier
          .fillMaxWidth()
          .testTag("payment_paid_to_input")
      )

      FormFieldInput(
        value = recipientPhone,
        onValueChange = { recipientPhone = it },
        label = "Phone Number",
        placeholder = "Enter phone number",
        icon = Icons.Default.Phone,
        isNumeric = true,
        modifier = Modifier
          .fillMaxWidth()
          .testTag("payment_recipient_phone_input")
      )

      // Payment Type Select Tag + Payment Notes Tab right beside it
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.Top
      ) {
        FormSelectDropdown(
          selectedValue = paymentCategory,
          options = PAYMENT_CATEGORY_OPTIONS,
          onValueSelected = { paymentCategory = it },
          label = "Payment Type",
          icon = Icons.Default.Payment,
          modifier = Modifier.weight(1f),
          testTagName = "payment_category_dropdown"
        )
        FormFieldInput(
          value = paymentNotes,
          onValueChange = { paymentNotes = it },
          label = "Payment Notes",
          placeholder = "Enter notes...",
          icon = Icons.Default.ReceiptLong,
          modifier = Modifier
            .weight(1f)
            .testTag("payment_notes_input")
        )
      }

      FormFieldInput(
        value = amountText,
        onValueChange = { amountText = it.filter { ch -> ch.isDigit() } },
        label = "Payment Amount (₹)",
        placeholder = "0",
        icon = Icons.Default.CurrencyRupee,
        isNumeric = true,
        modifier = Modifier
          .fillMaxWidth()
          .testTag("payment_amount_input")
      )

      FormSelectDropdown(
        selectedValue = paymentChannel,
        options = PAYMENT_CHANNEL_OPTIONS,
        onValueSelected = { paymentChannel = it },
        label = "Payment Mode",
        icon = Icons.Default.Payment,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "payment_channel_dropdown"
      )

      FormSelectDropdown(
        selectedValue = paymentStatus,
        options = PAYMENT_STATUS_OPTIONS,
        onValueSelected = { paymentStatus = it },
        label = "Payment Status",
        icon = Icons.Default.CurrencyRupee,
        modifier = Modifier.fillMaxWidth(),
        testTagName = "payment_status_dropdown"
      )

      FormCalendarDateField(
        dateValue = paymentDate,
        onDateChange = { paymentDate = it },
        label = "Payment Date (DD-MM-YYYY)",
        modifier = Modifier.fillMaxWidth()
      )

      FormFieldInput(
        value = referenceNumber,
        onValueChange = { referenceNumber = it },
        label = "Transaction / Reference No.",
        placeholder = "Optional UPI / UTR / Receipt No.",
        icon = Icons.Default.ReceiptLong,
        modifier = Modifier
          .fillMaxWidth()
          .testTag("payment_reference_input")
      )

      HorizontalDivider(color = CardBorder.copy(alpha = 0.65f), modifier = Modifier.padding(vertical = 2.dp))
      Surface(
        color = if (paymentStatus == "Paid") KpiGreenBg else KpiOrangeBg,
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(
          1.dp,
          (if (paymentStatus == "Paid") KpiGreenIcon else KpiOrangeIcon).copy(alpha = 0.35f)
        ),
        modifier = Modifier.fillMaxWidth()
      ) {
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 10.dp),
          verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
          Text(
            text = listOf(paidTo.trim(), paymentCategory, paymentNotes.trim())
              .filter { it.isNotBlank() }
              .joinToString(" • "),
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            color = TextPrimaryDark
          )
          Text(
            text = buildString {
              if (recipientPhone.isNotBlank()) append("Phone: $recipientPhone • ")
              append("Date: ${paymentDate.ifBlank { defaultDate }} • Mode: $paymentChannel")
            },
            fontSize = 11.5.sp,
            color = TextPrimaryDark
          )
          Text(
            text = "${if (paymentStatus == "Paid") "PAID" else "PENDING"}: ${formatInr(parsedAmount)}",
            fontSize = 15.sp,
            fontWeight = FontWeight.ExtraBold,
            color = if (paymentStatus == "Paid") KpiGreenIcon else KpiOrangeIcon
          )
        }
      }
    }
  }
}

@Composable
fun KpiDetailsDialog(
  spec: KpiCardSpec,
  onDismiss: () -> Unit,
  onOpenSection: (CrmSection) -> Unit,
) {
  CrmFormModalShell(
    badgeText = "LIVE TELEMETRY BREAKDOWN",
    badgeBg = spec.iconBg,
    badgeFg = spec.iconTint,
    title = spec.title.replace("\n", " "),
    subtitle = "Synchronized in real time with Cloud Firestore.",
    primaryButtonText = "Open ${spec.targetSection.title}",
    primaryButtonColor = SidebarActiveBlue,
    activeSection = spec.targetSection,
    onSelectSection = onOpenSection,
    onDismiss = onDismiss,
    onConfirm = {
      onDismiss()
      onOpenSection(spec.targetSection)
    }
  ) {
    Surface(
      color = spec.iconBg,
      shape = RoundedCornerShape(14.dp),
      border = BorderStroke(1.dp, spec.iconTint.copy(alpha = 0.3f)),
      modifier = Modifier.fillMaxWidth()
    ) {
      Column(modifier = Modifier.padding(18.dp)) {
        Text("CURRENT LIVE METRIC", fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, color = spec.iconTint)
        Spacer(modifier = Modifier.height(6.dp))
        Text(spec.valueText, fontSize = 28.sp, fontWeight = FontWeight.ExtraBold, color = TextPrimaryDark)
      }
    }
    Text(
      text = "Tap 'Open ${spec.targetSection.title}' below to inspect individual records, create or edit entries, or export audit-ready reports.",
      style = MaterialTheme.typography.bodyMedium,
      color = TextSecondarySlate
    )
  }
}
