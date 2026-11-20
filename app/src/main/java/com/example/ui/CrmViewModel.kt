package com.example.ui

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.Booking
import com.example.data.CrmRepository
import com.example.data.CrmSection
import com.example.data.Customer
import com.example.data.Driver
import com.example.data.InflowCategory
import com.example.data.Lead
import com.example.data.PaymentRecord
import com.example.data.UiState
import com.example.data.Vehicle
import com.google.firebase.firestore.FirebaseFirestoreException
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class CrmViewModel(
  private val repository: CrmRepository,
  private val currentUserId: String,
) : ViewModel() {

  private val _selectedSection = MutableStateFlow(CrmSection.DASHBOARD)
  val selectedSection: StateFlow<CrmSection> = _selectedSection.asStateFlow()

  private val _selectedInflowCategory = MutableStateFlow(InflowCategory.ALL_INFLOWS)
  val selectedInflowCategory: StateFlow<InflowCategory> = _selectedInflowCategory.asStateFlow()

  private val _statusBanner = MutableStateFlow<String?>(null)
  val statusBanner: StateFlow<String?> = _statusBanner.asStateFlow()

  private val _latestInvoiceBooking = MutableStateFlow<Booking?>(null)
  val latestInvoiceBooking: StateFlow<Booking?> = _latestInvoiceBooking.asStateFlow()

  private val _isActionBusy = MutableStateFlow(false)
  val isActionBusy: StateFlow<Boolean> = _isActionBusy.asStateFlow()

  private val _agencyName = MutableStateFlow("")
  val agencyName: StateFlow<String> = _agencyName.asStateFlow()

  private val _agencyGstin = MutableStateFlow("")
  val agencyGstin: StateFlow<String> = _agencyGstin.asStateFlow()

  private val _defaultGstPercent = MutableStateFlow(0)
  val defaultGstPercent: StateFlow<Int> = _defaultGstPercent.asStateFlow()

  init {
    viewModelScope.launch(kotlinx.coroutines.Dispatchers.IO) {
      repository.purgeLegacyDefaultData(currentUserId)
    }
  }

  val bookingsState: StateFlow<UiState<List<Booking>>> =
    repository.observeBookings(currentUserId)
      .map<List<Booking>, UiState<List<Booking>>> { UiState.Success(it) }
      .catch { error ->
        val firestoreError = generateSequence(error) { it.cause }
          .filterIsInstance<FirebaseFirestoreException>()
          .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        val rootError = firestoreError ?: error
        Log.w(TAG, "Error observing bookings", rootError)
        emit(UiState.Error(rootError.message ?: "Failed to load bookings"))
      }
      .stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = UiState.Loading
      )

  val driversState: StateFlow<UiState<List<Driver>>> =
    repository.observeDrivers(currentUserId)
      .map<List<Driver>, UiState<List<Driver>>> { UiState.Success(it) }
      .catch { error ->
        val firestoreError = generateSequence(error) { it.cause }
          .filterIsInstance<FirebaseFirestoreException>()
          .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        val rootError = firestoreError ?: error
        Log.w(TAG, "Error observing drivers", rootError)
        emit(UiState.Error(rootError.message ?: "Failed to load drivers"))
      }
      .stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = UiState.Loading
      )

  val vehiclesState: StateFlow<UiState<List<Vehicle>>> =
    repository.observeVehicles(currentUserId)
      .map<List<Vehicle>, UiState<List<Vehicle>>> { UiState.Success(it) }
      .catch { error ->
        val firestoreError = generateSequence(error) { it.cause }
          .filterIsInstance<FirebaseFirestoreException>()
          .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        val rootError = firestoreError ?: error
        Log.w(TAG, "Error observing vehicles", rootError)
        emit(UiState.Error(rootError.message ?: "Failed to load vehicles"))
      }
      .stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = UiState.Loading
      )

  val leadsState: StateFlow<UiState<List<Lead>>> =
    repository.observeLeads(currentUserId)
      .map<List<Lead>, UiState<List<Lead>>> { UiState.Success(it) }
      .catch { error ->
        val firestoreError = generateSequence(error) { it.cause }
          .filterIsInstance<FirebaseFirestoreException>()
          .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        val rootError = firestoreError ?: error
        Log.w(TAG, "Error observing leads", rootError)
        emit(UiState.Error(rootError.message ?: "Failed to load leads"))
      }
      .stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = UiState.Loading
      )

  val customersState: StateFlow<UiState<List<Customer>>> =
    repository.observeCustomers(currentUserId)
      .map<List<Customer>, UiState<List<Customer>>> { UiState.Success(it) }
      .catch { error ->
        val firestoreError = generateSequence(error) { it.cause }
          .filterIsInstance<FirebaseFirestoreException>()
          .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        val rootError = firestoreError ?: error
        Log.w(TAG, "Error observing customers", rootError)
        emit(UiState.Error(rootError.message ?: "Failed to load customers"))
      }
      .stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = UiState.Loading
      )

  val paymentsState: StateFlow<UiState<List<PaymentRecord>>> =
    repository.observePayments(currentUserId)
      .map<List<PaymentRecord>, UiState<List<PaymentRecord>>> { UiState.Success(it) }
      .catch { error ->
        val firestoreError = generateSequence(error) { it.cause }
          .filterIsInstance<FirebaseFirestoreException>()
          .firstOrNull()
        if (firestoreError == null && error is CancellationException) throw error
        val rootError = firestoreError ?: error
        Log.w(TAG, "Error observing payments", rootError)
        emit(UiState.Error(rootError.message ?: "Failed to load payments"))
      }
      .stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
        initialValue = UiState.Loading
      )

  fun selectSection(section: CrmSection) {
    _selectedSection.value = section
  }

  fun selectInflowCategory(category: InflowCategory) {
    _selectedInflowCategory.value = category
  }

  fun clearBanner() {
    _statusBanner.value = null
  }

  fun showStatusMessage(message: String) {
    // Details saved notification disabled per user request
  }

  fun openInvoicePdfForBooking(booking: Booking) {
    _latestInvoiceBooking.value = booking
  }

  fun dismissInvoicePdfDialog() {
    _latestInvoiceBooking.value = null
  }

  fun todayDateString(): String {
    val sdf = SimpleDateFormat("dd-MM-yyyy", Locale.US)
    return sdf.format(Date())
  }

  fun loadLiveDemoData() {
    // Default/demo data seeding disabled per user requirement: keep only saved data.
  }

  fun refreshRevenueMetrics() {
    // Details saved notification disabled per user request
  }

  fun saveBookingDetails(
    existingBooking: Booking?,
    customerName: String,
    companyName: String = "",
    customerAddress: String = "",
    customerPhone: String,
    pickupLocation: String,
    dropLocation: String,
    tripPackage: String = "Only Drop",
    vehicleCategory: String,
    vehicleModel: String = "",
    vehicleNumber: String,
    driverName: String,
    driverPhone: String = "",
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
  ) {
    val safeBase = baseAmount.coerceAtLeast(0L)
    val safeToll = tollCharges.coerceAtLeast(0L)
    val safeParking = parkingCharges.coerceAtLeast(0L)
    val safeGst = gstAmount.coerceAtLeast(0L)
    val totalAmount = safeBase + safeToll + safeParking + safeGst
    val resolvedCustomer = customerName.trim()

    viewModelScope.launch {
      _isActionBusy.value = true
      val bookingPayload = (existingBooking ?: Booking()).copy(
        customerName = resolvedCustomer,
        companyName = companyName.trim(),
        customerAddress = customerAddress.trim(),
        customerPhone = customerPhone.trim(),
        pickupLocation = pickupLocation.trim(),
        dropLocation = dropLocation.trim(),
        tripPackage = tripPackage.ifBlank { "Only Drop" },
        vehicleCategory = vehicleCategory.ifBlank { "Sedan" },
        vehicleModel = vehicleModel.trim(),
        vehicleNumber = vehicleNumber.trim(),
        driverName = driverName.trim(),
        driverPhone = driverPhone.trim(),
        tripStatus = tripStatus.ifBlank { "Active" },
        paymentStatus = paymentStatus.ifBlank { "Paid" },
        paymentChannel = paymentChannel.trim().ifBlank { "UPI" },
        baseAmount = safeBase,
        tollCharges = safeToll,
        parkingCharges = safeParking,
        gstAmount = safeGst,
        totalAmount = totalAmount.coerceAtLeast(0L),
        expenseAmount = expenseAmount.coerceAtLeast(0L),
        distanceKm = distanceKm.coerceAtLeast(0L),
        tripDate = tripDate.trim().ifBlank { todayDateString() },
      )

      val result = if (existingBooking != null && existingBooking.id.isNotBlank() && existingBooking.createdAt != null) {
        repository.updateBooking(bookingPayload)
      } else {
        repository.addBooking(bookingPayload)
      }
      _isActionBusy.value = false
      result.fold(
        onSuccess = {
          // Automatically sync customer details (name, address, mobile number, total trips) to Customer Data
          if (resolvedCustomer.isNotBlank()) {
            val currentCustomers = (customersState.value as? UiState.Success<List<Customer>>)?.data ?: emptyList()
            val currentBookings = (bookingsState.value as? UiState.Success<List<Booking>>)?.data ?: emptyList()
            val resolvedPhone = bookingPayload.customerPhone
            val resolvedAddress = bookingPayload.customerAddress.ifBlank {
              if (bookingPayload.pickupLocation.isNotBlank() || bookingPayload.dropLocation.isNotBlank()) {
                "${bookingPayload.pickupLocation} → ${bookingPayload.dropLocation}"
              } else {
                bookingPayload.companyName
              }
            }
            val existingCust = currentCustomers.firstOrNull {
              it.name.equals(resolvedCustomer, ignoreCase = true) ||
                (resolvedPhone.isNotBlank() && it.phone == resolvedPhone)
            }
            val matchingTripCount = (currentBookings.count {
              it.customerName.equals(resolvedCustomer, ignoreCase = true) ||
                (resolvedPhone.isNotBlank() && it.customerPhone == resolvedPhone)
            } + if (existingBooking == null) 1 else 0).toLong().coerceAtLeast(1L)

            if (existingCust != null && existingCust.id.isNotBlank() && existingCust.createdAt != null) {
              repository.updateCustomer(
                existingCust.copy(
                  name = resolvedCustomer,
                  address = bookingPayload.customerAddress.ifBlank { existingCust.address.ifBlank { resolvedAddress } },
                  phone = resolvedPhone.ifBlank { existingCust.phone },
                  companyName = bookingPayload.companyName.ifBlank { existingCust.companyName },
                  totalBookings = matchingTripCount.coerceAtLeast(existingCust.totalBookings)
                )
              )
            } else if (existingCust == null) {
              repository.addCustomer(
                Customer(
                  name = resolvedCustomer,
                  address = resolvedAddress,
                  phone = resolvedPhone,
                  email = "",
                  companyName = bookingPayload.companyName,
                  gstin = "",
                  totalBookings = matchingTripCount,
                  totalBilled = totalAmount,
                  pendingBalance = if (bookingPayload.paymentStatus == "Pending") totalAmount else 0L
                )
              )
            }
          }

          _latestInvoiceBooking.value = bookingPayload
        },
        onFailure = { }
      )
    }
  }

  fun createBooking(
    customerName: String,
    companyName: String = "",
    customerAddress: String = "",
    customerPhone: String,
    pickupLocation: String,
    dropLocation: String,
    tripPackage: String = "Only Drop",
    vehicleCategory: String,
    vehicleModel: String = "",
    vehicleNumber: String,
    driverName: String,
    driverPhone: String = "",
    tripStatus: String,
    paymentStatus: String,
    paymentChannel: String,
    baseAmount: Long,
    tollCharges: Long = 0L,
    parkingCharges: Long = 0L,
    gstAmount: Long = 0L,
    expenseAmount: Long,
    distanceKm: Long,
    tripDate: String,
  ) {
    saveBookingDetails(
      existingBooking = null,
      customerName = customerName,
      companyName = companyName,
      customerAddress = customerAddress,
      customerPhone = customerPhone,
      pickupLocation = pickupLocation,
      dropLocation = dropLocation,
      tripPackage = tripPackage,
      vehicleCategory = vehicleCategory,
      vehicleModel = vehicleModel,
      vehicleNumber = vehicleNumber,
      driverName = driverName,
      driverPhone = driverPhone,
      tripStatus = tripStatus,
      paymentStatus = paymentStatus,
      paymentChannel = paymentChannel,
      baseAmount = baseAmount,
      tollCharges = tollCharges,
      parkingCharges = parkingCharges,
      gstAmount = gstAmount,
      expenseAmount = expenseAmount,
      distanceKm = distanceKm,
      tripDate = tripDate,
    )
  }

  fun updateBookingStatus(booking: Booking, newTripStatus: String) {
    viewModelScope.launch {
      repository.updateBooking(booking.copy(tripStatus = newTripStatus))
    }
  }

  fun toggleBookingPaymentStatus(booking: Booking) {
    val nextPayment = if (booking.paymentStatus == "Paid") "Pending" else "Paid"
    viewModelScope.launch {
      repository.updateBooking(booking.copy(paymentStatus = nextPayment))
    }
  }

  fun updateBookingPayment(booking: Booking, paymentStatus: String, paymentChannel: String) {
    val safeStatus = paymentStatus.trim().ifBlank { "Paid" }
    val safeChannel = paymentChannel.trim().ifBlank { "UPI" }
    viewModelScope.launch {
      repository.updateBooking(
        booking.copy(
          paymentStatus = safeStatus,
          paymentChannel = safeChannel
        )
      )
    }
  }

  fun updateBookingExpenses(booking: Booking, newExpense: Long, newDistanceKm: Long) {
    viewModelScope.launch {
      repository.updateBooking(
        booking.copy(
          expenseAmount = newExpense.coerceAtLeast(0L),
          distanceKm = newDistanceKm.coerceAtLeast(0L)
        )
      )
    }
  }

  fun deleteBooking(bookingId: String) {
    viewModelScope.launch {
      repository.deleteBooking(bookingId)
    }
  }

  fun saveDriverDetails(
    existingDriver: Driver?,
    name: String,
    phone: String,
    address: String = "",
    licenseNumber: String,
    aadharNumber: String = "",
    selfiePhotoUri: String = "",
    documentsUploaded: String = "",
    assignedVehicle: String,
    vehicleCategory: String,
    status: String,
    tripsCompleted: Long = existingDriver?.tripsCompleted ?: 0L,
    earningsTotal: Long = existingDriver?.earningsTotal ?: 0L,
  ) {
    val resolvedName = name.trim()
    viewModelScope.launch {
      val payload = (existingDriver ?: Driver()).copy(
        name = resolvedName,
        phone = phone.trim(),
        address = address.trim(),
        licenseNumber = licenseNumber.trim(),
        aadharNumber = aadharNumber.trim(),
        selfiePhotoUri = selfiePhotoUri.trim(),
        documentsUploaded = documentsUploaded.trim(),
        assignedVehicle = assignedVehicle.trim(),
        vehicleCategory = vehicleCategory.ifBlank { "Sedan" },
        status = status.ifBlank { "Available" },
        tripsCompleted = tripsCompleted.coerceAtLeast(0L),
        earningsTotal = earningsTotal.coerceAtLeast(0L),
      )
      if (existingDriver != null && existingDriver.id.isNotBlank() && existingDriver.createdAt != null) {
        repository.updateDriver(payload)
      } else {
        repository.addDriver(payload)
      }
    }
  }

  fun createDriver(
    name: String,
    phone: String,
    licenseNumber: String,
    assignedVehicle: String,
    vehicleCategory: String,
    status: String,
  ) {
    saveDriverDetails(
      existingDriver = null,
      name = name,
      phone = phone,
      licenseNumber = licenseNumber,
      assignedVehicle = assignedVehicle,
      vehicleCategory = vehicleCategory,
      status = status
    )
  }

  fun cycleDriverStatus(driver: Driver) {
    val nextStatus = when (driver.status) {
      "Available" -> "On Trip"
      "On Trip" -> "Off Duty"
      else -> "Available"
    }
    viewModelScope.launch {
      repository.updateDriver(driver.copy(status = nextStatus))
    }
  }

  fun deleteDriver(driverId: String) {
    viewModelScope.launch {
      repository.deleteDriver(driverId)
    }
  }

  fun saveVehicleDetails(
    existingVehicle: Vehicle?,
    registrationNumber: String,
    modelName: String,
    manufacturingYear: String = "",
    category: String,
    status: String = "Available",
    maintenanceCost: Long = 0L,
    serviceDate: String = "",
    nextServiceDate: String = "",
    serviceKilometers: Long = 0L,
    presentRunningKilometers: Long = 0L,
    nextServiceKilometers: Long = 0L,
    partsChanged: String = "",
    insuranceDetails: String = "",
    insuranceExpiryDate: String = "",
    fitnessDetails: String = "",
    fitnessExpiryDate: String = "",
    pollutionDetails: String = "",
    pollutionExpiryDate: String = "",
    serviceNotes: String = "",
  ) {
    val resolvedReg = registrationNumber.trim()
    viewModelScope.launch {
      val payload = (existingVehicle ?: Vehicle()).copy(
        registrationNumber = resolvedReg,
        modelName = modelName.trim(),
        manufacturingYear = manufacturingYear.trim(),
        category = category.ifBlank { "Sedan" },
        status = status.ifBlank { "Available" },
        maintenanceCost = maintenanceCost.coerceAtLeast(0L),
        serviceDate = serviceDate.trim(),
        nextServiceDate = nextServiceDate.trim(),
        serviceKilometers = serviceKilometers.coerceAtLeast(0L),
        presentRunningKilometers = presentRunningKilometers.coerceAtLeast(0L),
        nextServiceKilometers = nextServiceKilometers.coerceAtLeast(0L),
        partsChanged = partsChanged.trim(),
        insuranceDetails = insuranceDetails.trim(),
        insuranceExpiryDate = insuranceExpiryDate.trim(),
        fitnessDetails = fitnessDetails.trim(),
        fitnessExpiryDate = fitnessExpiryDate.trim(),
        pollutionDetails = pollutionDetails.trim(),
        pollutionExpiryDate = pollutionExpiryDate.trim(),
        serviceNotes = serviceNotes.trim(),
      )
      if (existingVehicle != null && existingVehicle.id.isNotBlank() && existingVehicle.createdAt != null) {
        repository.updateVehicle(payload)
      } else {
        repository.addVehicle(payload)
      }
    }
  }

  fun createVehicle(
    registrationNumber: String,
    modelName: String,
    category: String,
    status: String,
    maintenanceCost: Long,
    nextServiceDate: String,
    serviceNotes: String,
  ) {
    saveVehicleDetails(
      existingVehicle = null,
      registrationNumber = registrationNumber,
      modelName = modelName,
      category = category,
      status = status,
      maintenanceCost = maintenanceCost,
      nextServiceDate = nextServiceDate,
      serviceNotes = serviceNotes
    )
  }

  fun cycleVehicleStatus(vehicle: Vehicle) {
    val nextStatus = when (vehicle.status) {
      "Available" -> "On Trip"
      "On Trip" -> "Maintenance"
      else -> "Available"
    }
    viewModelScope.launch {
      repository.updateVehicle(vehicle.copy(status = nextStatus))
    }
  }

  fun deleteVehicle(vehicleId: String) {
    viewModelScope.launch {
      repository.deleteVehicle(vehicleId)
    }
  }

  fun saveLeadDetails(
    existingLead: Lead?,
    clientName: String,
    clientPhone: String,
    customerAddress: String = "",
    clientEmail: String = "",
    pickupLocation: String = "",
    dropLocation: String = "",
    routeSummary: String = "",
    travelDateTime: String = "",
    tripType: String = "One-Way Cab",
    preferredCategory: String = "AC Sedan (Dzire / Aura / Amaze)",
    quotedAmount: Long = 0L,
    source: String = "Direct Phone Call",
    status: String = existingLead?.status ?: "New (Fresh Inquiry)",
    priority: String = "Medium",
    passengersCount: Long = 1L,
    tripNotes: String = "",
    referrerName: String = "",
    referrerPhone: String = "",
    referrerOrganization: String = "",
    referralCommission: String = "",
    commissionStatus: String = "None (No Commission)",
    referenceNotes: String = "",
  ) {
    val resolvedClient = clientName.trim()
    val cleanPickup = pickupLocation.trim()
    val cleanDrop = dropLocation.trim()
    val resolvedRoute = routeSummary.trim().ifBlank {
      when {
        cleanPickup.isNotBlank() && cleanDrop.isNotBlank() -> "$cleanPickup to $cleanDrop"
        cleanPickup.isNotBlank() -> cleanPickup
        else -> cleanDrop
      }
    }
    viewModelScope.launch {
      val payload = (existingLead ?: Lead()).copy(
        clientName = resolvedClient,
        clientPhone = clientPhone.trim(),
        customerAddress = customerAddress.trim(),
        clientEmail = clientEmail.trim(),
        pickupLocation = cleanPickup,
        dropLocation = cleanDrop,
        routeSummary = resolvedRoute,
        travelDateTime = travelDateTime.trim(),
        tripType = tripType.ifBlank { "One-Way Cab" },
        preferredCategory = preferredCategory.ifBlank { "AC Sedan (Dzire / Aura / Amaze)" },
        quotedAmount = quotedAmount.coerceAtLeast(0L),
        status = status.ifBlank { "New (Fresh Inquiry)" },
        priority = priority.ifBlank { "Medium" },
        passengersCount = passengersCount.coerceAtLeast(1L),
        tripNotes = tripNotes.trim(),
        source = source.trim().ifBlank { "Direct Phone Call" },
        referrerName = referrerName.trim(),
        referrerPhone = referrerPhone.trim(),
        referrerOrganization = referrerOrganization.trim(),
        referralCommission = referralCommission.trim(),
        commissionStatus = commissionStatus.ifBlank { "None (No Commission)" },
        referenceNotes = referenceNotes.trim(),
      )
      if (existingLead != null && existingLead.id.isNotBlank() && existingLead.createdAt != null) {
        repository.updateLead(payload)
      } else {
        repository.addLead(payload)
      }
    }
  }

  fun createLead(
    clientName: String,
    clientPhone: String,
    routeSummary: String,
    preferredCategory: String,
    quotedAmount: Long,
    source: String,
  ) {
    saveLeadDetails(
      existingLead = null,
      clientName = clientName,
      clientPhone = clientPhone,
      routeSummary = routeSummary,
      preferredCategory = preferredCategory,
      quotedAmount = quotedAmount,
      source = source,
      status = "New (Fresh Inquiry)"
    )
  }

  fun convertLeadToBooking(lead: Lead) {
    viewModelScope.launch {
      if (lead.createdAt != null) {
        repository.updateLead(lead.copy(status = "Confirmed / Converted"))
      }
      val base = lead.quotedAmount.coerceAtLeast(0L)
      val gst = (base * _defaultGstPercent.value) / 100L
      val resolvedPickup = lead.pickupLocation.ifBlank { lead.routeSummary.substringBefore(" to ") }
      val resolvedDrop = lead.dropLocation.ifBlank { lead.routeSummary.substringAfter(" to ", lead.routeSummary) }
      val mappedFleetCategory = when {
        lead.preferredCategory.contains("Compact", ignoreCase = true) -> "Compact SUVs"
        lead.preferredCategory.contains("Traveller", ignoreCase = true) ||
          lead.preferredCategory.contains("Tempo", ignoreCase = true) -> "Tourist Travellers"
        lead.preferredCategory.contains("SUV", ignoreCase = true) -> "SUVs"
        else -> "Sedan"
      }
      val mappedTripPackage = when {
        lead.tripType.equals("One-Way Cab", ignoreCase = true) -> "Only Drop"
        lead.tripType.isBlank() -> "Only Drop"
        else -> lead.tripType
      }
      val convertedBooking = Booking(
        customerName = lead.clientName,
        customerAddress = lead.customerAddress,
        customerPhone = lead.clientPhone,
        pickupLocation = resolvedPickup,
        dropLocation = resolvedDrop,
        tripPackage = mappedTripPackage,
        vehicleCategory = mappedFleetCategory,
        vehicleNumber = "",
        driverName = "",
        tripStatus = "Active",
        paymentStatus = "Pending",
        paymentChannel = "UPI",
        baseAmount = base,
        tollCharges = 0L,
        parkingCharges = 0L,
        gstAmount = gst,
        totalAmount = base + gst,
        expenseAmount = 0L,
        distanceKm = 0L,
        tripDate = todayDateString(),
      )
      repository.addBooking(convertedBooking).onSuccess {
        _latestInvoiceBooking.value = convertedBooking
      }
    }
  }

  fun deleteLead(leadId: String) {
    viewModelScope.launch {
      repository.deleteLead(leadId)
    }
  }

  fun saveCustomerDetails(
    existingCustomer: Customer?,
    name: String,
    address: String = "",
    phone: String,
    email: String = "",
    companyName: String = "",
    gstin: String = "",
    totalBookings: Long = existingCustomer?.totalBookings ?: 1L,
    totalBilled: Long = existingCustomer?.totalBilled ?: 0L,
    pendingBalance: Long = existingCustomer?.pendingBalance ?: 0L,
  ) {
    val resolvedName = name.trim()
    val resolvedCompany = companyName.trim()
    viewModelScope.launch {
      val payload = (existingCustomer ?: Customer()).copy(
        name = resolvedName,
        address = address.trim(),
        phone = phone.trim(),
        email = email.trim(),
        companyName = resolvedCompany,
        gstin = gstin.trim(),
        totalBookings = totalBookings.coerceAtLeast(0L),
        totalBilled = totalBilled.coerceAtLeast(0L),
        pendingBalance = pendingBalance.coerceAtLeast(0L),
      )
      if (existingCustomer != null && existingCustomer.id.isNotBlank() && existingCustomer.createdAt != null) {
        repository.updateCustomer(payload)
      } else {
        repository.addCustomer(payload)
      }
    }
  }

  fun createCustomer(
    name: String,
    phone: String,
    email: String,
    companyName: String,
    gstin: String,
    totalBilled: Long,
    pendingBalance: Long,
  ) {
    saveCustomerDetails(null, name, "", phone, email, companyName, gstin, 1L, totalBilled, pendingBalance)
  }

  fun deleteCustomer(customerId: String) {
    viewModelScope.launch {
      if (customerId.isNotBlank()) {
        repository.deleteCustomer(customerId)
      }
    }
  }

  fun settleCustomerBalance(customer: Customer) {
    viewModelScope.launch {
      if (customer.createdAt != null) {
        repository.updateCustomer(customer.copy(pendingBalance = 0L))
      }
    }
  }

  fun savePaymentRecord(
    existingPayment: PaymentRecord?,
    paymentCategory: String,
    paymentNotes: String,
    amount: Long,
    paidTo: String,
    recipientPhone: String = "",
    paymentChannel: String,
    paymentStatus: String,
    paymentDate: String,
    referenceNumber: String,
  ) {
    viewModelScope.launch {
      val payload = (existingPayment ?: PaymentRecord()).copy(
        paymentCategory = paymentCategory.trim().ifBlank { "EMI Payment" },
        paymentNotes = paymentNotes.trim(),
        amount = amount.coerceAtLeast(0L),
        paidTo = paidTo.trim(),
        recipientPhone = recipientPhone.trim(),
        paymentChannel = paymentChannel.trim().ifBlank { "UPI" },
        paymentStatus = paymentStatus.trim().ifBlank { "Paid" },
        paymentDate = paymentDate.trim().ifBlank { todayDateString() },
        referenceNumber = referenceNumber.trim(),
      )
      if (existingPayment != null && existingPayment.id.isNotBlank() && existingPayment.createdAt != null) {
        repository.updatePayment(payload)
      } else {
        repository.addPayment(payload)
      }
    }
  }

  fun togglePaymentRecordStatus(payment: PaymentRecord) {
    val nextStatus = if (payment.paymentStatus == "Paid") "Pending" else "Paid"
    viewModelScope.launch {
      repository.updatePayment(payment.copy(paymentStatus = nextStatus))
    }
  }

  fun deletePaymentRecord(paymentId: String) {
    viewModelScope.launch {
      if (paymentId.isNotBlank()) {
        repository.deletePayment(paymentId)
      }
    }
  }

  fun updateSystemSettings(agency: String, gstin: String, gstSlab: Int) {
    _agencyName.value = agency.trim()
    _agencyGstin.value = gstin.trim()
    _defaultGstPercent.value = gstSlab.coerceIn(0, 18)
  }

  companion object {
    private const val TAG = "CrmViewModel"
    private const val STOP_TIMEOUT_MILLIS = 5000L
  }
}

fun formatInr(amount: Long): String {
  val formatter = NumberFormat.getNumberInstance(Locale("en", "IN"))
  return "₹${formatter.format(amount)}"
}
