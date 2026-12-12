package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Business
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Payments
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Receipt
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.auth.CompanyRegistration
import com.example.auth.SubscriptionPlan
import com.example.auth.SubscriptionStore
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSurface
import com.example.ui.theme.KpiGreenBg
import com.example.ui.theme.KpiGreenIcon
import com.example.ui.theme.KpiRedBg
import com.example.ui.theme.KpiRedIcon
import com.example.ui.theme.NewBookingGreen
import com.example.ui.theme.SidebarActiveBlue
import com.example.ui.theme.TextPrimaryDark
import com.example.ui.theme.TextSecondarySlate

@Composable
fun CompanyRegistrationFormCard(
  existingRegistration: CompanyRegistration?,
  defaultAgencyName: String,
  defaultAgencyGstin: String,
  userEmail: String,
  selectedPlan: SubscriptionPlan,
  onSelectPlan: (String) -> Unit,
  onRegisterAndPay: (CompanyRegistration, String) -> Unit,
  modifier: Modifier = Modifier,
) {
  var companyName by remember(existingRegistration, defaultAgencyName) {
    mutableStateOf(existingRegistration?.companyName?.ifBlank { defaultAgencyName } ?: defaultAgencyName)
  }
  var ownerName by remember(existingRegistration) {
    mutableStateOf(existingRegistration?.ownerName ?: "")
  }
  var businessEmail by remember(existingRegistration, userEmail) {
    mutableStateOf(
      existingRegistration?.businessEmail?.ifBlank { userEmail }
        ?: userEmail.takeIf { it.contains("@") }.orEmpty()
    )
  }
  var mobileNumber by remember(existingRegistration) {
    mutableStateOf(existingRegistration?.mobileNumber ?: "")
  }
  var gstin by remember(existingRegistration, defaultAgencyGstin) {
    mutableStateOf(existingRegistration?.gstin?.ifBlank { defaultAgencyGstin } ?: defaultAgencyGstin)
  }
  var companyAddress by remember(existingRegistration) {
    mutableStateOf(existingRegistration?.companyAddress ?: "")
  }
  var cityState by remember(existingRegistration) {
    mutableStateOf(existingRegistration?.cityState ?: "")
  }
  var paymentMethod by remember(existingRegistration) {
    mutableStateOf(existingRegistration?.paymentMethod?.ifBlank { "UPI" } ?: "UPI")
  }
  var formError by remember { mutableStateOf<String?>(null) }

  val fieldColors = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = SidebarActiveBlue,
    unfocusedBorderColor = Color(0xFFCBD9F3),
    focusedContainerColor = Color.White,
    unfocusedContainerColor = Color(0xFFF6F9FF)
  )

  val paymentMethods = listOf("UPI", "Card", "Net Banking")

  Card(
    shape = RoundedCornerShape(18.dp),
    colors = CardDefaults.cardColors(containerColor = CardSurface),
    border = BorderStroke(1.8.dp, SidebarActiveBlue.copy(alpha = 0.55f)),
    elevation = CardDefaults.cardElevation(defaultElevation = 5.dp),
    modifier = modifier
      .fillMaxWidth()
      .testTag("company_registration_form_card")
  ) {
    Column(
      modifier = Modifier.padding(18.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
      // Header
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
      ) {
        Row(
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(10.dp),
          modifier = Modifier.weight(1f)
        ) {
          Box(
            modifier = Modifier
              .size(42.dp)
              .clip(RoundedCornerShape(12.dp))
              .background(
                Brush.linearGradient(
                  colors = listOf(Color(0xFF0058DF), Color(0xFF7C3AED))
                )
              ),
            contentAlignment = Alignment.Center
          ) {
            Icon(
              imageVector = Icons.Default.Business,
              contentDescription = null,
              tint = Color.White,
              modifier = Modifier.size(22.dp)
            )
          }
          Column(modifier = Modifier.weight(1f)) {
            Text(
              text = stringResource(R.string.company_registration_title),
              fontWeight = FontWeight.ExtraBold,
              fontSize = 17.sp,
              color = TextPrimaryDark
            )
            Text(
              text = stringResource(R.string.company_registration_subtitle),
              fontSize = 12.sp,
              color = TextSecondarySlate
            )
          }
        }

        if (existingRegistration != null) {
          Surface(
            color = KpiGreenBg,
            shape = RoundedCornerShape(999.dp)
          ) {
            Text(
              text = "REGISTERED",
              color = KpiGreenIcon,
              fontSize = 10.sp,
              fontWeight = FontWeight.ExtraBold,
              modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
            )
          }
        }
      }

      HorizontalDivider(color = CardBorder)

      // 1. Company Name
      OutlinedTextField(
        value = companyName,
        onValueChange = {
          companyName = capitalizeFirstAlphabet(it)
          formError = null
        },
        label = { Text(stringResource(R.string.company_name_label)) },
        placeholder = { Text("Enter company / travel agency name") },
        leadingIcon = { Icon(Icons.Default.Business, contentDescription = null, tint = SidebarActiveBlue) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
        shape = RoundedCornerShape(12.dp),
        colors = fieldColors,
        modifier = Modifier
          .fillMaxWidth()
          .testTag("company_reg_name_input")
      )

      // 2. Owner / Contact Person Name
      OutlinedTextField(
        value = ownerName,
        onValueChange = {
          ownerName = capitalizeFirstAlphabet(it)
          formError = null
        },
        label = { Text(stringResource(R.string.owner_name_label)) },
        placeholder = { Text("Enter full name") },
        leadingIcon = { Icon(Icons.Default.Person, contentDescription = null, tint = SidebarActiveBlue) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
        shape = RoundedCornerShape(12.dp),
        colors = fieldColors,
        modifier = Modifier
          .fillMaxWidth()
          .testTag("company_reg_owner_input")
      )

      // 3. Business Email
      OutlinedTextField(
        value = businessEmail,
        onValueChange = {
          businessEmail = it
          formError = null
        },
        label = { Text(stringResource(R.string.business_email_label)) },
        placeholder = { Text("company@domain.com") },
        leadingIcon = { Icon(Icons.Default.Email, contentDescription = null, tint = SidebarActiveBlue) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
        shape = RoundedCornerShape(12.dp),
        colors = fieldColors,
        modifier = Modifier
          .fillMaxWidth()
          .testTag("company_reg_email_input")
      )

      // 4. Mobile Number
      OutlinedTextField(
        value = mobileNumber,
        onValueChange = { raw ->
          mobileNumber = raw.filter { it.isDigit() || it == '+' || it == ' ' || it == '-' }.take(15)
          formError = null
        },
        label = { Text(stringResource(R.string.company_phone_label)) },
        placeholder = { Text("Enter 10-digit mobile number") },
        leadingIcon = { Icon(Icons.Default.Phone, contentDescription = null, tint = SidebarActiveBlue) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
        shape = RoundedCornerShape(12.dp),
        colors = fieldColors,
        modifier = Modifier
          .fillMaxWidth()
          .testTag("company_reg_phone_input")
      )

      // 5. GSTIN (Optional)
      OutlinedTextField(
        value = gstin,
        onValueChange = {
          gstin = it.uppercase().take(15)
          formError = null
        },
        label = { Text(stringResource(R.string.company_gstin_label)) },
        placeholder = { Text("e.g. 27AABCU9603R1ZM") },
        leadingIcon = { Icon(Icons.Default.Receipt, contentDescription = null, tint = SidebarActiveBlue) },
        singleLine = true,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
        shape = RoundedCornerShape(12.dp),
        colors = fieldColors,
        modifier = Modifier
          .fillMaxWidth()
          .testTag("company_reg_gstin_input")
      )

      // 6. Company Address
      OutlinedTextField(
        value = companyAddress,
        onValueChange = {
          companyAddress = capitalizeFirstAlphabet(it)
          formError = null
        },
        label = { Text(stringResource(R.string.company_address_label)) },
        placeholder = { Text("Office / Garage Street Address") },
        leadingIcon = { Icon(Icons.Default.LocationOn, contentDescription = null, tint = SidebarActiveBlue) },
        maxLines = 2,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
        shape = RoundedCornerShape(12.dp),
        colors = fieldColors,
        modifier = Modifier
          .fillMaxWidth()
          .testTag("company_reg_address_input")
      )

      // 7. City & State
      OutlinedTextField(
        value = cityState,
        onValueChange = {
          cityState = capitalizeFirstAlphabet(it)
          formError = null
        },
        label = { Text(stringResource(R.string.company_city_state_label)) },
        placeholder = { Text("Enter city and state") },
        singleLine = true,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
        shape = RoundedCornerShape(12.dp),
        colors = fieldColors,
        modifier = Modifier
          .fillMaxWidth()
          .testTag("company_reg_city_state_input")
      )

      // 8. Select Subscription Plan
      Text(
        text = "Selected Subscription Plan",
        fontWeight = FontWeight.Bold,
        fontSize = 13.sp,
        color = TextPrimaryDark
      )
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
      ) {
        SubscriptionStore.PLANS.forEach { plan ->
          val isSelected = plan.id == selectedPlan.id
          Surface(
            color = if (isSelected) SidebarActiveBlue else Color(0xFFF1F5FF),
            shape = RoundedCornerShape(12.dp),
            border = BorderStroke(
              width = if (isSelected) 1.5.dp else 1.dp,
              color = if (isSelected) SidebarActiveBlue else CardBorder
            ),
            modifier = Modifier
              .weight(1f)
              .heightIn(min = 48.dp)
              .clip(RoundedCornerShape(12.dp))
              .clickable {
                onSelectPlan(plan.id)
                formError = null
              }
              .testTag("company_reg_plan_${plan.id.lowercase()}")
          ) {
            Column(
              modifier = Modifier.padding(horizontal = 6.dp, vertical = 8.dp),
              horizontalAlignment = Alignment.CenterHorizontally,
              verticalArrangement = Arrangement.Center
            ) {
              Text(
                text = plan.name.replace(" Plan", ""),
                color = if (isSelected) Color.White else TextPrimaryDark,
                fontSize = 11.5.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
              )
              Text(
                text = "₹${plan.priceInr}",
                color = if (isSelected) Color.White else SidebarActiveBlue,
                fontSize = 13.sp,
                fontWeight = FontWeight.ExtraBold
              )
            }
          }
        }
      }

      // 9. Payment Method
      Text(
        text = "Payment Method",
        fontWeight = FontWeight.Bold,
        fontSize = 13.sp,
        color = TextPrimaryDark
      )
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
      ) {
        paymentMethods.forEach { method ->
          val isSelected = paymentMethod == method
          Surface(
            color = if (isSelected) Color(0xFF059669) else Color(0xFFF6F9FF),
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(
              width = if (isSelected) 1.5.dp else 1.dp,
              color = if (isSelected) Color(0xFF059669) else CardBorder
            ),
            modifier = Modifier
              .weight(1f)
              .heightIn(min = 48.dp)
              .clip(RoundedCornerShape(10.dp))
              .clickable {
                paymentMethod = method
                formError = null
              }
              .testTag("company_reg_payment_${method.lowercase().replace(" ", "_")}")
          ) {
            Box(
              contentAlignment = Alignment.Center,
              modifier = Modifier.padding(horizontal = 8.dp, vertical = 10.dp)
            ) {
              Text(
                text = method,
                color = if (isSelected) Color.White else TextPrimaryDark,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
              )
            }
          }
        }
      }

      // Payment Summary Box
      Surface(
        color = Color(0xFFF0F6FF),
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, Color(0xFFBFDBFE)),
        modifier = Modifier.fillMaxWidth()
      ) {
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp, vertical = 12.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically
        ) {
          Column(modifier = Modifier.weight(1f)) {
            Text(
              text = "${selectedPlan.name} (${selectedPlan.durationDays} days)",
              fontWeight = FontWeight.ExtraBold,
              fontSize = 13.5.sp,
              color = TextPrimaryDark
            )
            Text(
              text = "Pay via $paymentMethod",
              fontSize = 12.sp,
              color = TextSecondarySlate
            )
          }
          Text(
            text = "₹${selectedPlan.priceInr}",
            fontWeight = FontWeight.ExtraBold,
            fontSize = 22.sp,
            color = Color(0xFF059669)
          )
        }
      }

      // Validation error
      if (!formError.isNullOrBlank()) {
        Surface(
          color = KpiRedBg,
          shape = RoundedCornerShape(10.dp),
          border = BorderStroke(1.dp, KpiRedIcon.copy(alpha = 0.35f)),
          modifier = Modifier
            .fillMaxWidth()
            .testTag("company_reg_error")
        ) {
          Text(
            text = formError ?: "",
            color = KpiRedIcon,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(10.dp)
          )
        }
      }

      Spacer(modifier = Modifier.height(2.dp))

      // Register & Pay Button at end of Registration Form
      Button(
        onClick = {
          val cleanCompany = companyName.trim()
          val cleanOwner = ownerName.trim()
          val cleanEmail = businessEmail.trim()
          val cleanPhone = mobileNumber.trim()
          val digitsOnly = cleanPhone.filter { it.isDigit() }
          val cleanAddress = companyAddress.trim()

          val validationError = when {
            cleanCompany.isEmpty() -> "Please enter your Company / Travel Agency Name."
            cleanOwner.isEmpty() -> "Please enter the Owner / Contact Person Name."
            cleanEmail.isEmpty() || !cleanEmail.contains("@") || !cleanEmail.contains(".") ->
              "Please enter a valid Business Email Address."
            digitsOnly.length < 10 -> "Please enter a valid 10-digit Mobile / Contact Number."
            cleanAddress.isEmpty() -> "Please enter your Company Address."
            else -> null
          }

          if (validationError != null) {
            formError = validationError
          } else {
            formError = null
            val registration = CompanyRegistration(
              companyName = cleanCompany,
              ownerName = cleanOwner,
              businessEmail = cleanEmail,
              mobileNumber = cleanPhone,
              gstin = gstin.trim().uppercase(),
              companyAddress = cleanAddress,
              cityState = cityState.trim(),
              paymentMethod = paymentMethod,
              selectedPlanId = selectedPlan.id,
              registeredAtMillis = System.currentTimeMillis()
            )
            onRegisterAndPay(registration, selectedPlan.id)
          }
        },
        colors = ButtonDefaults.buttonColors(containerColor = NewBookingGreen),
        shape = RoundedCornerShape(14.dp),
        contentPadding = PaddingValues(vertical = 15.dp),
        modifier = Modifier
          .fillMaxWidth()
          .heightIn(min = 52.dp)
          .testTag("company_register_pay_button")
      ) {
        Icon(
          imageVector = Icons.Default.Payments,
          contentDescription = null,
          tint = Color.White,
          modifier = Modifier.size(20.dp)
        )
        Spacer(modifier = Modifier.width(8.dp))
        Text(
          text = "${stringResource(R.string.register_and_pay_button)} — ₹${selectedPlan.priceInr}",
          fontSize = 15.sp,
          fontWeight = FontWeight.ExtraBold,
          color = Color.White
        )
      }

      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier.align(Alignment.CenterHorizontally)
      ) {
        Icon(
          imageVector = Icons.Default.CheckCircle,
          contentDescription = null,
          tint = KpiGreenIcon,
          modifier = Modifier.size(14.dp)
        )
        Text(
          text = "Saves company profile to Settings & activates plan immediately",
          fontSize = 11.5.sp,
          color = TextSecondarySlate
        )
      }
    }
  }
}
