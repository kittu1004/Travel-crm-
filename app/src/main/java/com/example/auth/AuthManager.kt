package com.example.auth

import android.app.Activity
import android.content.Context
import android.util.Log
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DirectionsCar
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import com.example.R
import com.example.ui.theme.CanvasBackground
import com.example.ui.theme.CardBorder
import com.example.ui.theme.CardSurface
import com.example.ui.theme.KpiGreenBg
import com.example.ui.theme.KpiGreenIcon
import com.example.ui.theme.KpiRedBg
import com.example.ui.theme.KpiRedIcon
import com.example.ui.theme.SidebarActiveBlue
import com.example.ui.theme.TextPrimaryDark
import com.example.ui.theme.TextSecondarySlate
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.Companion.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
import com.google.firebase.Firebase
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.auth
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

/**
 * 1. Silent Auto-Sign-In on Startup using GetGoogleIdOption (one credential option per request).
 */
fun attemptAutoSignIn(
  context: Context,
  credentialManager: CredentialManager,
  onAuthSuccess: () -> Unit,
  onUnauthenticated: () -> Unit,
  scope: CoroutineScope,
) {
  if (Firebase.auth.currentUser != null) {
    onAuthSuccess()
    return
  }
  val clientId = try {
    context.getString(R.string.default_web_client_id)
  } catch (_: Exception) {
    onUnauthenticated()
    return
  }
  val googleIdOption = GetGoogleIdOption.Builder()
    .setFilterByAuthorizedAccounts(true)
    .setServerClientId(clientId)
    .setAutoSelectEnabled(true)
    .build()
  val request = GetCredentialRequest.Builder()
    .addCredentialOption(googleIdOption)
    .build()
  scope.launch {
    try {
      val cred = credentialManager.getCredential(context, request).credential
      if (cred is CustomCredential && cred.type == TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
        val token = GoogleIdTokenCredential.createFrom(cred.data).idToken
        Firebase.auth.signInWithCredential(GoogleAuthProvider.getCredential(token, null)).await()
        onAuthSuccess()
      } else {
        onUnauthenticated()
      }
    } catch (_: Exception) {
      onUnauthenticated()
    }
  }
}

/**
 * 2. Interactive Google Sign-In using GetSignInWithGoogleOption (one credential option per request).
 */
fun onGoogleSignInClicked(
  context: Context,
  credentialManager: CredentialManager,
  onAuthSuccess: () -> Unit,
  onAuthError: (String) -> Unit,
  scope: CoroutineScope,
  onAuthCancelled: () -> Unit = {},
) {
  val clientId = try {
    context.getString(R.string.default_web_client_id)
  } catch (_: Exception) {
    onAuthError("Google Sign-In configuration missing: default_web_client_id not found.")
    return
  }
  val signInOption = GetSignInWithGoogleOption.Builder(serverClientId = clientId).build()
  val request = GetCredentialRequest.Builder()
    .addCredentialOption(signInOption)
    .build()
  scope.launch {
    try {
      val activityContext = context as? Activity ?: context
      val cred = credentialManager.getCredential(activityContext, request).credential
      if (cred is CustomCredential && cred.type == TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
        val token = GoogleIdTokenCredential.createFrom(cred.data).idToken
        Firebase.auth.signInWithCredential(GoogleAuthProvider.getCredential(token, null)).await()
        onAuthSuccess()
      } else {
        onAuthError("Unexpected credential type returned by Google Sign-In.")
      }
    } catch (e: GetCredentialCancellationException) {
      Log.w("Auth", "Google Sign-In flow cancelled or dismissed: ${e.message}", e)
      onAuthCancelled()
    } catch (e: Exception) {
      Log.e("Auth", "Google Sign-In failed", e)
      onAuthError(e.localizedMessage ?: "Google Sign-In failed. Please try again.")
    }
  }
}

/**
 * 3. Unified Sign-Out Flow clearing Credential Manager state, Firebase Auth, and Email session.
 */
fun signOut(
  context: Context,
  scope: CoroutineScope = CoroutineScope(Dispatchers.Main),
  onSignOutComplete: () -> Unit = {},
) {
  val credentialManager = CredentialManager.create(context)
  scope.launch {
    withContext(NonCancellable) {
      try {
        credentialManager.clearCredentialState(ClearCredentialStateRequest())
      } catch (e: Exception) {
        Log.w("Auth", "Failed to clear credential state: ${e.message}")
      } finally {
        Firebase.auth.signOut()
        EmailAuthStore.logout(context)
        MobileAuthStore.logout(context)
        onSignOutComplete()
      }
    }
  }
}

@Composable
fun AuthScreen(
  onAuthSuccess: () -> Unit = {},
) {
  val context = LocalContext.current
  val focusManager = LocalFocusManager.current
  val scope = rememberCoroutineScope()
  val credentialManager = remember(context) { CredentialManager.create(context) }

  val hasAccount = remember { EmailAuthStore.hasRegisteredAccount(context) }
  // 0 = Login, 1 = Register
  var selectedTab by remember { mutableIntStateOf(if (hasAccount) 0 else 1) }

  var emailAddress by remember { mutableStateOf(EmailAuthStore.getLastEmail(context)) }
  var password by remember { mutableStateOf("") }
  var confirmPassword by remember { mutableStateOf("") }
  var showPassword by remember { mutableStateOf(false) }
  var showConfirmPassword by remember { mutableStateOf(false) }

  var isEmailLoading by remember { mutableStateOf(false) }
  var isGoogleLoading by remember { mutableStateOf(false) }
  var errorMessage by remember { mutableStateOf<String?>(null) }
  var infoMessage by remember { mutableStateOf<String?>(null) }
  var showForgotPasswordDialog by remember { mutableStateOf(false) }

  val isBusy = isEmailLoading || isGoogleLoading

  fun submitEmailForm() {
    focusManager.clearFocus()
    errorMessage = null
    infoMessage = null
    isEmailLoading = true

    if (selectedTab == 0) {
      val result = EmailAuthStore.verifyCredentials(context, emailAddress, password)
      result.onSuccess { verifiedEmail ->
        EmailAuthStore.markSessionLoggedIn(context, verifiedEmail)
        isEmailLoading = false
        onAuthSuccess()
      }.onFailure { err ->
        isEmailLoading = false
        errorMessage = err.message ?: "Invalid email or password."
      }
    } else {
      val result = EmailAuthStore.registerAccount(context, emailAddress, password, confirmPassword)
      result.onSuccess { registeredEmail ->
        EmailAuthStore.markSessionLoggedIn(context, registeredEmail)
        isEmailLoading = false
        onAuthSuccess()
      }.onFailure { err ->
        isEmailLoading = false
        errorMessage = err.message ?: "Registration failed."
      }
    }
  }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(CanvasBackground)
      .windowInsetsPadding(WindowInsets.safeDrawing)
      .imePadding()
      .verticalScroll(rememberScrollState()),
    horizontalAlignment = Alignment.CenterHorizontally
  ) {
    // Top Vibrant Royal-Blue Wave Header matching the Dashboard theme
    Box(
      modifier = Modifier
        .fillMaxWidth()
        .height(210.dp)
        .background(
          Brush.linearGradient(
            colors = listOf(Color(0xFF0052D4), Color(0xFF0088F5), Color(0xFF0EC3FF)),
            start = Offset(0f, 0f),
            end = Offset(900f, 500f)
          )
        ),
      contentAlignment = Alignment.Center
    ) {
      Canvas(modifier = Modifier.fillMaxSize()) {
        val w = size.width
        val h = size.height
        val wave1 = Path().apply {
          moveTo(0f, h * 0.78f)
          cubicTo(w * 0.35f, h * 0.55f, w * 0.68f, h * 0.35f, w, h * 0.25f)
          lineTo(w, h)
          lineTo(0f, h)
          close()
        }
        drawPath(path = wave1, color = Color.White.copy(alpha = 0.11f))

        val wave2 = Path().apply {
          moveTo(w * 0.12f, h)
          cubicTo(w * 0.48f, h * 0.65f, w * 0.80f, h * 0.52f, w, h * 0.45f)
          lineTo(w, h)
          close()
        }
        drawPath(path = wave2, color = Color.White.copy(alpha = 0.14f))
      }

      Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.padding(bottom = 26.dp)
      ) {
        Box(
          modifier = Modifier
            .size(64.dp)
            .clip(RoundedCornerShape(18.dp))
            .background(Color.White),
          contentAlignment = Alignment.Center
        ) {
          Icon(
            imageVector = Icons.Default.DirectionsCar,
            contentDescription = stringResource(R.string.app_name),
            tint = Color(0xFF0058DF),
            modifier = Modifier.size(36.dp)
          )
        }
        Spacer(modifier = Modifier.height(12.dp))
        Text(
          text = stringResource(R.string.app_name),
          fontSize = 26.sp,
          fontWeight = FontWeight.ExtraBold,
          color = Color.White,
          letterSpacing = 0.4.sp
        )
      }
    }

    // Main Elevated White Login Card
    Card(
      modifier = Modifier
        .fillMaxWidth()
        .widthIn(max = 460.dp)
        .padding(horizontal = 20.dp)
        .offset(y = (-34).dp),
      shape = RoundedCornerShape(24.dp),
      colors = CardDefaults.cardColors(containerColor = CardSurface),
      border = BorderStroke(1.dp, CardBorder),
      elevation = CardDefaults.cardElevation(defaultElevation = 6.dp)
    ) {
      Column(
        modifier = Modifier
          .fillMaxWidth()
          .padding(22.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
      ) {
        // 1. Continue with Google Button (Jetpack Credential Manager + Firebase Auth)
        OutlinedButton(
          onClick = {
            focusManager.clearFocus()
            errorMessage = null
            infoMessage = null
            isGoogleLoading = true
            onGoogleSignInClicked(
              context = context,
              credentialManager = credentialManager,
              onAuthSuccess = {
                isGoogleLoading = false
                onAuthSuccess()
              },
              onAuthError = { msg ->
                isGoogleLoading = false
                errorMessage = msg
              },
              scope = scope,
              onAuthCancelled = {
                isGoogleLoading = false
              }
            )
          },
          enabled = !isBusy,
          shape = RoundedCornerShape(14.dp),
          border = BorderStroke(1.5.dp, Color(0xFFCBD5E1)),
          colors = ButtonDefaults.outlinedButtonColors(
            containerColor = Color.White,
            contentColor = TextPrimaryDark
          ),
          modifier = Modifier
            .fillMaxWidth()
            .height(52.dp)
            .testTag("google_sign_in_button")
        ) {
          if (isGoogleLoading) {
            CircularProgressIndicator(
              modifier = Modifier.size(22.dp),
              color = SidebarActiveBlue,
              strokeWidth = 2.dp
            )
          } else {
            Box(
              modifier = Modifier
                .size(26.dp)
                .clip(CircleShape)
                .background(Color(0xFF4285F4)),
              contentAlignment = Alignment.Center
            ) {
              Text(
                text = "G",
                color = Color.White,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 15.sp
              )
            }
            Spacer(modifier = Modifier.width(10.dp))
            Text(
              text = stringResource(R.string.continue_with_google),
              fontSize = 15.sp,
              fontWeight = FontWeight.ExtraBold,
              color = TextPrimaryDark
            )
          }
        }

        Text(
          text = "Real-time two-way cloud sync between Android & Chrome Website",
          fontSize = 11.5.sp,
          fontWeight = FontWeight.Bold,
          color = SidebarActiveBlue,
          textAlign = TextAlign.Center,
          modifier = Modifier.fillMaxWidth()
        )

        // Divider between Google Sign-In and Email/Password Login
        Row(
          modifier = Modifier.fillMaxWidth(),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
          HorizontalDivider(modifier = Modifier.weight(1f), color = CardBorder)
          Text(
            text = "or continue with email",
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            color = TextSecondarySlate
          )
          HorizontalDivider(modifier = Modifier.weight(1f), color = CardBorder)
        }

        // 2. Segmented Pill Switcher: Login / Register
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(Color(0xFFF1F5F9))
            .padding(4.dp),
          horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
          listOf("Login", "Register").forEachIndexed { idx, label ->
            val isSelected = selectedTab == idx
            Surface(
              color = if (isSelected) SidebarActiveBlue else Color.Transparent,
              shape = RoundedCornerShape(9.dp),
              modifier = Modifier
                .weight(1f)
                .height(44.dp)
                .clip(RoundedCornerShape(9.dp))
                .clickable(enabled = !isBusy) {
                  selectedTab = idx
                  errorMessage = null
                  infoMessage = null
                }
                .testTag("auth_tab_${label.lowercase()}")
            ) {
              Box(contentAlignment = Alignment.Center) {
                Text(
                  text = label,
                  fontSize = 14.sp,
                  fontWeight = FontWeight.ExtraBold,
                  color = if (isSelected) Color.White else TextSecondarySlate
                )
              }
            }
          }
        }

        // Email Address Input
        OutlinedTextField(
          value = emailAddress,
          onValueChange = { raw ->
            emailAddress = raw.trim()
            errorMessage = null
          },
          label = { Text(stringResource(R.string.email_address_label)) },
          placeholder = { Text(stringResource(R.string.email_address_placeholder)) },
          leadingIcon = {
            Icon(
              imageVector = Icons.Default.Email,
              contentDescription = null,
              tint = SidebarActiveBlue
            )
          },
          singleLine = true,
          enabled = !isBusy,
          keyboardOptions = KeyboardOptions(
            keyboardType = KeyboardType.Email,
            imeAction = ImeAction.Next
          ),
          shape = RoundedCornerShape(12.dp),
          colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = SidebarActiveBlue,
            unfocusedBorderColor = CardBorder,
            focusedLabelColor = SidebarActiveBlue
          ),
          modifier = Modifier
            .fillMaxWidth()
            .testTag("login_email_input")
        )

        // Password Input
        OutlinedTextField(
          value = password,
          onValueChange = {
            password = it
            errorMessage = null
          },
          label = { Text(stringResource(R.string.password_label)) },
          placeholder = { Text(stringResource(R.string.password_placeholder)) },
          leadingIcon = {
            Icon(
              imageVector = Icons.Default.Lock,
              contentDescription = null,
              tint = SidebarActiveBlue
            )
          },
          trailingIcon = {
            IconButton(
              onClick = { showPassword = !showPassword },
              modifier = Modifier.size(48.dp)
            ) {
              Icon(
                imageVector = if (showPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                contentDescription = if (showPassword) "Hide password" else "Show password",
                tint = TextSecondarySlate
              )
            }
          },
          visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
          singleLine = true,
          enabled = !isBusy,
          keyboardOptions = KeyboardOptions(
            keyboardType = KeyboardType.Password,
            imeAction = if (selectedTab == 1) ImeAction.Next else ImeAction.Done
          ),
          keyboardActions = KeyboardActions(
            onDone = {
              if (selectedTab == 0 && !isBusy) {
                submitEmailForm()
              }
            }
          ),
          shape = RoundedCornerShape(12.dp),
          colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = SidebarActiveBlue,
            unfocusedBorderColor = CardBorder,
            focusedLabelColor = SidebarActiveBlue
          ),
          modifier = Modifier
            .fillMaxWidth()
            .testTag("login_password_input")
        )

        // Confirm Password Input (Register mode)
        if (selectedTab == 1) {
          OutlinedTextField(
            value = confirmPassword,
            onValueChange = {
              confirmPassword = it
              errorMessage = null
            },
            label = { Text(stringResource(R.string.confirm_password_label)) },
            placeholder = { Text(stringResource(R.string.confirm_password_placeholder)) },
            leadingIcon = {
              Icon(
                imageVector = Icons.Default.Lock,
                contentDescription = null,
                tint = SidebarActiveBlue
              )
            },
            trailingIcon = {
              IconButton(
                onClick = { showConfirmPassword = !showConfirmPassword },
                modifier = Modifier.size(48.dp)
              ) {
                Icon(
                  imageVector = if (showConfirmPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                  contentDescription = if (showConfirmPassword) "Hide confirm password" else "Show confirm password",
                  tint = TextSecondarySlate
                )
              }
            },
            visualTransformation = if (showConfirmPassword) VisualTransformation.None else PasswordVisualTransformation(),
            singleLine = true,
            enabled = !isBusy,
            keyboardOptions = KeyboardOptions(
              keyboardType = KeyboardType.Password,
              imeAction = ImeAction.Done
            ),
            keyboardActions = KeyboardActions(
              onDone = {
                if (!isBusy) {
                  submitEmailForm()
                }
              }
            ),
            shape = RoundedCornerShape(12.dp),
            colors = OutlinedTextFieldDefaults.colors(
              focusedBorderColor = SidebarActiveBlue,
              unfocusedBorderColor = CardBorder,
              focusedLabelColor = SidebarActiveBlue
            ),
            modifier = Modifier
              .fillMaxWidth()
              .testTag("login_confirm_password_input")
          )
        } else {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.End
          ) {
            TextButton(
              onClick = { showForgotPasswordDialog = true },
              enabled = !isBusy,
              modifier = Modifier.testTag("forgot_password_button")
            ) {
              Text(
                text = "Forgot Password?",
                color = SidebarActiveBlue,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold
              )
            }
          }
        }

        if (errorMessage != null) {
          Surface(
            color = KpiRedBg,
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(1.dp, KpiRedIcon.copy(alpha = 0.35f)),
            modifier = Modifier.fillMaxWidth()
          ) {
            Text(
              text = errorMessage ?: "",
              color = KpiRedIcon,
              fontSize = 13.sp,
              fontWeight = FontWeight.Bold,
              modifier = Modifier.padding(12.dp),
              textAlign = TextAlign.Center
            )
          }
        }

        if (infoMessage != null) {
          Surface(
            color = KpiGreenBg,
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(1.dp, KpiGreenIcon.copy(alpha = 0.35f)),
            modifier = Modifier.fillMaxWidth()
          ) {
            Text(
              text = infoMessage ?: "",
              color = KpiGreenIcon,
              fontSize = 13.sp,
              fontWeight = FontWeight.Bold,
              modifier = Modifier.padding(12.dp),
              textAlign = TextAlign.Center
            )
          }
        }

        // Primary Email Login / Register Button
        Button(
          onClick = { submitEmailForm() },
          enabled = !isBusy,
          modifier = Modifier
            .fillMaxWidth()
            .height(52.dp)
            .testTag(if (selectedTab == 0) "email_login_button" else "email_register_button"),
          shape = RoundedCornerShape(14.dp),
          colors = ButtonDefaults.buttonColors(
            containerColor = SidebarActiveBlue,
            contentColor = Color.White
          )
        ) {
          if (isEmailLoading) {
            CircularProgressIndicator(
              modifier = Modifier.size(22.dp),
              color = Color.White,
              strokeWidth = 2.dp
            )
          } else {
            Text(
              text = if (selectedTab == 0) stringResource(R.string.login_button) else stringResource(R.string.register_login_button),
              fontSize = 15.sp,
              fontWeight = FontWeight.ExtraBold
            )
          }
        }
      }
    }
  }

  if (showForgotPasswordDialog) {
    ResetPasswordDialog(
      initialEmail = emailAddress,
      onDismiss = { showForgotPasswordDialog = false },
      onResetSuccess = { updatedEmail ->
        emailAddress = updatedEmail
        password = ""
        confirmPassword = ""
        selectedTab = 0
        showForgotPasswordDialog = false
        infoMessage = "Password updated for $updatedEmail. Please login."
      }
    )
  }
}

@Composable
private fun ResetPasswordDialog(
  initialEmail: String,
  onDismiss: () -> Unit,
  onResetSuccess: (String) -> Unit,
) {
  val context = LocalContext.current

  var resetEmail by remember { mutableStateOf(initialEmail) }
  var newPassword by remember { mutableStateOf("") }
  var confirmNewPassword by remember { mutableStateOf("") }
  var showPwd by remember { mutableStateOf(false) }
  var dialogError by remember { mutableStateOf<String?>(null) }

  AlertDialog(
    onDismissRequest = onDismiss,
    containerColor = CardSurface,
    shape = RoundedCornerShape(18.dp),
    title = {
      Text(
        text = "Reset Password",
        fontWeight = FontWeight.ExtraBold,
        fontSize = 18.sp,
        color = TextPrimaryDark
      )
    },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        OutlinedTextField(
          value = resetEmail,
          onValueChange = { raw ->
            resetEmail = raw.trim()
            dialogError = null
          },
          label = { Text("Registered Email Address") },
          singleLine = true,
          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
          modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
          value = newPassword,
          onValueChange = {
            newPassword = it
            dialogError = null
          },
          label = { Text("New Password (min 6 chars)") },
          visualTransformation = if (showPwd) VisualTransformation.None else PasswordVisualTransformation(),
          trailingIcon = {
            IconButton(onClick = { showPwd = !showPwd }) {
              Icon(
                imageVector = if (showPwd) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                contentDescription = "Toggle password visibility"
              )
            }
          },
          singleLine = true,
          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
          modifier = Modifier.fillMaxWidth()
        )
        OutlinedTextField(
          value = confirmNewPassword,
          onValueChange = {
            confirmNewPassword = it
            dialogError = null
          },
          label = { Text("Confirm New Password") },
          visualTransformation = if (showPwd) VisualTransformation.None else PasswordVisualTransformation(),
          singleLine = true,
          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
          modifier = Modifier.fillMaxWidth()
        )

        if (dialogError != null) {
          Text(
            text = dialogError ?: "",
            color = KpiRedIcon,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold
          )
        }
      }
    },
    confirmButton = {
      Button(
        onClick = {
          dialogError = null
          EmailAuthStore.resetPassword(context, resetEmail, newPassword, confirmNewPassword)
            .onSuccess { onResetSuccess(it) }
            .onFailure { dialogError = it.message }
        },
        colors = ButtonDefaults.buttonColors(containerColor = SidebarActiveBlue)
      ) {
        Text("Update Password", fontWeight = FontWeight.Bold)
      }
    },
    dismissButton = {
      TextButton(onClick = onDismiss) {
        Text("Cancel")
      }
    }
  )
}

@Composable
fun MandatoryPasswordChangeScreen(
  userEmail: String,
  onPasswordChanged: () -> Unit,
  onSignOut: () -> Unit,
) {
  val context = LocalContext.current
  val focusManager = LocalFocusManager.current

  var newPassword by remember { mutableStateOf("") }
  var confirmPassword by remember { mutableStateOf("") }
  var showNewPassword by remember { mutableStateOf(false) }
  var showConfirmPassword by remember { mutableStateOf(false) }
  var errorMessage by remember { mutableStateOf<String?>(null) }
  var isSubmitting by remember { mutableStateOf(false) }

  fun submitPasswordChange() {
    focusManager.clearFocus()
    errorMessage = null
    isSubmitting = true
    EmailAuthStore.completeFirstLoginPasswordChange(
      context = context,
      rawEmail = userEmail,
      newPassword = newPassword,
      confirmPassword = confirmPassword
    ).onSuccess {
      isSubmitting = false
      onPasswordChanged()
    }.onFailure { err ->
      isSubmitting = false
      errorMessage = err.message ?: "Unable to update password."
    }
  }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(CanvasBackground)
      .windowInsetsPadding(WindowInsets.safeDrawing)
      .imePadding()
      .verticalScroll(rememberScrollState()),
    horizontalAlignment = Alignment.CenterHorizontally
  ) {
    Box(
      modifier = Modifier
        .fillMaxWidth()
        .height(190.dp)
        .background(
          Brush.linearGradient(
            colors = listOf(Color(0xFF0052D4), Color(0xFF0088F5), Color(0xFF0EC3FF)),
            start = Offset(0f, 0f),
            end = Offset(900f, 500f)
          )
        ),
      contentAlignment = Alignment.Center
    ) {
      Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.padding(bottom = 20.dp, start = 20.dp, end = 20.dp)
      ) {
        Box(
          modifier = Modifier
            .size(58.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(Color.White),
          contentAlignment = Alignment.Center
        ) {
          Icon(
            imageVector = Icons.Default.Lock,
            contentDescription = "Change Password Required",
            tint = Color(0xFF0058DF),
            modifier = Modifier.size(32.dp)
          )
        }
        Spacer(modifier = Modifier.height(10.dp))
        Text(
          text = "Change Your Password",
          fontSize = 22.sp,
          fontWeight = FontWeight.ExtraBold,
          color = Color.White
        )
        Text(
          text = "First-Login Security Setup",
          fontSize = 13.sp,
          fontWeight = FontWeight.SemiBold,
          color = Color(0xFFE0F2FE)
        )
      }
    }

    Card(
      modifier = Modifier
        .fillMaxWidth()
        .widthIn(max = 460.dp)
        .padding(horizontal = 20.dp)
        .offset(y = (-28).dp)
        .testTag("mandatory_password_change_card"),
      shape = RoundedCornerShape(24.dp),
      colors = CardDefaults.cardColors(containerColor = CardSurface),
      border = BorderStroke(1.dp, CardBorder),
      elevation = CardDefaults.cardElevation(defaultElevation = 6.dp)
    ) {
      Column(
        modifier = Modifier
          .fillMaxWidth()
          .padding(22.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
      ) {
        Surface(
          color = Color(0xFFEFF6FF),
          shape = RoundedCornerShape(12.dp),
          border = BorderStroke(1.dp, Color(0xFFBFDBFE)),
          modifier = Modifier.fillMaxWidth()
        ) {
          Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
          ) {
            Text(
              text = "Signed in as $userEmail",
              fontSize = 13.sp,
              fontWeight = FontWeight.ExtraBold,
              color = SidebarActiveBlue
            )
            Text(
              text = "You signed in with an Administrator-assigned default password. Create a new personal password to access the CRM Dashboard.",
              fontSize = 12.sp,
              color = TextSecondarySlate
            )
          }
        }

        OutlinedTextField(
          value = newPassword,
          onValueChange = {
            newPassword = it
            errorMessage = null
          },
          label = { Text("New Password *") },
          placeholder = { Text("Enter at least 6 characters") },
          leadingIcon = {
            Icon(
              imageVector = Icons.Default.Lock,
              contentDescription = null,
              tint = SidebarActiveBlue
            )
          },
          trailingIcon = {
            IconButton(
              onClick = { showNewPassword = !showNewPassword },
              modifier = Modifier.size(48.dp)
            ) {
              Icon(
                imageVector = if (showNewPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                contentDescription = if (showNewPassword) "Hide new password" else "Show new password",
                tint = TextSecondarySlate
              )
            }
          },
          visualTransformation = if (showNewPassword) VisualTransformation.None else PasswordVisualTransformation(),
          singleLine = true,
          enabled = !isSubmitting,
          keyboardOptions = KeyboardOptions(
            keyboardType = KeyboardType.Password,
            imeAction = ImeAction.Next
          ),
          shape = RoundedCornerShape(12.dp),
          colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = SidebarActiveBlue,
            unfocusedBorderColor = CardBorder,
            focusedLabelColor = SidebarActiveBlue
          ),
          modifier = Modifier
            .fillMaxWidth()
            .testTag("force_new_password_input")
        )

        OutlinedTextField(
          value = confirmPassword,
          onValueChange = {
            confirmPassword = it
            errorMessage = null
          },
          label = { Text("Confirm Password *") },
          placeholder = { Text("Re-enter your new password") },
          leadingIcon = {
            Icon(
              imageVector = Icons.Default.Lock,
              contentDescription = null,
              tint = SidebarActiveBlue
            )
          },
          trailingIcon = {
            IconButton(
              onClick = { showConfirmPassword = !showConfirmPassword },
              modifier = Modifier.size(48.dp)
            ) {
              Icon(
                imageVector = if (showConfirmPassword) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                contentDescription = if (showConfirmPassword) "Hide confirm password" else "Show confirm password",
                tint = TextSecondarySlate
              )
            }
          },
          visualTransformation = if (showConfirmPassword) VisualTransformation.None else PasswordVisualTransformation(),
          singleLine = true,
          enabled = !isSubmitting,
          keyboardOptions = KeyboardOptions(
            keyboardType = KeyboardType.Password,
            imeAction = ImeAction.Done
          ),
          keyboardActions = KeyboardActions(
            onDone = {
              if (!isSubmitting) submitPasswordChange()
            }
          ),
          shape = RoundedCornerShape(12.dp),
          colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = SidebarActiveBlue,
            unfocusedBorderColor = CardBorder,
            focusedLabelColor = SidebarActiveBlue
          ),
          modifier = Modifier
            .fillMaxWidth()
            .testTag("force_confirm_password_input")
        )

        if (errorMessage != null) {
          Surface(
            color = KpiRedBg,
            shape = RoundedCornerShape(10.dp),
            border = BorderStroke(1.dp, KpiRedIcon.copy(alpha = 0.35f)),
            modifier = Modifier.fillMaxWidth()
          ) {
            Text(
              text = errorMessage ?: "",
              color = KpiRedIcon,
              fontSize = 13.sp,
              fontWeight = FontWeight.Bold,
              modifier = Modifier.padding(12.dp),
              textAlign = TextAlign.Center
            )
          }
        }

        Button(
          onClick = { submitPasswordChange() },
          enabled = !isSubmitting,
          modifier = Modifier
            .fillMaxWidth()
            .height(52.dp)
            .testTag("force_change_password_submit"),
          shape = RoundedCornerShape(14.dp),
          colors = ButtonDefaults.buttonColors(
            containerColor = KpiGreenIcon,
            contentColor = Color.White
          )
        ) {
          if (isSubmitting) {
            CircularProgressIndicator(
              modifier = Modifier.size(22.dp),
              color = Color.White,
              strokeWidth = 2.dp
            )
          } else {
            Text(
              text = "Update Password & Open Dashboard",
              fontSize = 14.5.sp,
              fontWeight = FontWeight.ExtraBold
            )
          }
        }

        OutlinedButton(
          onClick = onSignOut,
          enabled = !isSubmitting,
          modifier = Modifier
            .fillMaxWidth()
            .height(48.dp)
            .testTag("force_change_password_signout"),
          shape = RoundedCornerShape(12.dp),
          border = BorderStroke(1.dp, CardBorder)
        ) {
          Text(
            text = "Sign Out",
            color = TextSecondarySlate,
            fontWeight = FontWeight.Bold
          )
        }
      }
    }
  }
}
