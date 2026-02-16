package ng.ihis.patient.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.launch
import ng.ihis.patient.data.ConsentRow
import ng.ihis.patient.data.IhisRepository
import ng.ihis.patient.data.PatientSummary
import ng.ihis.patient.data.SessionUser
import ng.ihis.patient.data.TimelineEntry

data class IhisUiState(
    val token: String = "",
    val user: SessionUser? = null,
    val email: String = "",
    val password: String = "",
    val isLoading: Boolean = false,
    val error: String? = null,
    val patientSearch: String = "",
    val patients: List<PatientSummary> = emptyList(),
    val selectedPatientId: String = "",
    val selectedPatientName: String = "",
    val timeline: List<TimelineEntry> = emptyList(),
    val consents: List<ConsentRow> = emptyList(),
    val consentClinicianId: String = "user-clinician-kano-001",
    val consentPurpose: String = "Continuity of care across pilot facilities",
    val activity: List<String> = listOf("Ready."),
)

class IhisViewModel : ViewModel() {
    private val repository = IhisRepository.create()

    var uiState by mutableStateOf(IhisUiState())
        private set

    fun setEmail(value: String) {
        uiState = uiState.copy(email = value)
    }

    fun setPassword(value: String) {
        uiState = uiState.copy(password = value)
    }

    fun setSearch(value: String) {
        uiState = uiState.copy(patientSearch = value)
    }

    fun setSelectedPatientId(value: String) {
        uiState = uiState.copy(selectedPatientId = value)
    }

    fun setConsentClinicianId(value: String) {
        uiState = uiState.copy(consentClinicianId = value)
    }

    fun setConsentPurpose(value: String) {
        uiState = uiState.copy(consentPurpose = value)
    }

    fun usePreset(email: String, password: String) {
        uiState = uiState.copy(email = email, password = password)
        addActivity("Preset selected for $email")
    }

    fun logout() {
        val email = uiState.user?.email
        uiState = IhisUiState()
        if (email != null) {
            addActivity("Logged out $email")
        }
    }

    fun login() {
        if (uiState.email.isBlank() || uiState.password.isBlank()) {
            uiState = uiState.copy(error = "Email and password are required")
            return
        }

        viewModelScope.launch {
            uiState = uiState.copy(isLoading = true, error = null)

            runCatching {
                val login = repository.login(uiState.email.trim(), uiState.password)
                val me = repository.me(login.accessToken)

                var nextState = uiState.copy(
                    token = login.accessToken,
                    user = me.user,
                    isLoading = false,
                    timeline = emptyList(),
                    consents = emptyList(),
                    error = null,
                    selectedPatientId = me.user.patientId ?: uiState.selectedPatientId,
                )

                if (me.user.role == "admin" || me.user.role == "clinician") {
                    val list = repository.listPatients(login.accessToken, null)
                    val first = list.patients.firstOrNull()
                    nextState = nextState.copy(
                        patients = list.patients,
                        selectedPatientId = first?.patientId ?: nextState.selectedPatientId,
                        selectedPatientName = first?.fullName ?: "",
                    )
                }

                uiState = nextState
                addActivity("Logged in as ${me.user.email} (${me.user.role})")
            }.onFailure { throwable ->
                uiState = uiState.copy(
                    isLoading = false,
                    error = throwable.message ?: "Login failed",
                )
                addActivity("Login failed: ${throwable.message}")
            }
        }
    }

    fun refreshPatients() {
        val token = uiState.token
        val user = uiState.user ?: return
        if (token.isBlank() || (user.role != "admin" && user.role != "clinician")) {
            return
        }

        viewModelScope.launch {
            runCatching {
                val list = repository.listPatients(token, uiState.patientSearch)
                uiState = uiState.copy(patients = list.patients)
                addActivity("Loaded ${list.patients.size} patients")
            }.onFailure { throwable ->
                uiState = uiState.copy(error = throwable.message ?: "Failed to refresh patients")
                addActivity("Patient refresh failed: ${throwable.message}")
            }
        }
    }

    fun selectPatient(patient: PatientSummary) {
        uiState = uiState.copy(
            selectedPatientId = patient.patientId,
            selectedPatientName = patient.fullName,
        )
    }

    fun loadTimeline() {
        val token = uiState.token
        val user = uiState.user ?: return
        val patientId = if (user.role == "patient") user.patientId ?: "" else uiState.selectedPatientId

        if (token.isBlank() || patientId.isBlank()) {
            uiState = uiState.copy(error = "Select a patient first")
            return
        }

        viewModelScope.launch {
            runCatching {
                val timeline = repository.timeline(token, patientId)
                uiState = uiState.copy(timeline = timeline.entries, error = null)
                addActivity("Timeline loaded for $patientId (${timeline.entries.size} records)")
            }.onFailure { throwable ->
                uiState = uiState.copy(
                    error = throwable.message ?: "Failed to load timeline",
                    timeline = emptyList(),
                )
                addActivity("Timeline load failed: ${throwable.message}")
            }
        }
    }

    fun loadConsents() {
        val token = uiState.token
        val user = uiState.user ?: return
        val patientId = if (user.role == "patient") user.patientId ?: "" else uiState.selectedPatientId

        if (token.isBlank() || patientId.isBlank()) {
            uiState = uiState.copy(error = "Select a patient first")
            return
        }

        viewModelScope.launch {
            runCatching {
                val response = repository.consents(token, patientId)
                uiState = uiState.copy(consents = response.consents, error = null)
                addActivity("Loaded ${response.consents.size} consents for $patientId")
            }.onFailure { throwable ->
                uiState = uiState.copy(
                    error = throwable.message ?: "Failed to load consents",
                    consents = emptyList(),
                )
                addActivity("Consent load failed: ${throwable.message}")
            }
        }
    }

    fun grantConsent() {
        val token = uiState.token
        val user = uiState.user ?: return
        val patientId = if (user.role == "patient") user.patientId ?: "" else uiState.selectedPatientId

        if (token.isBlank() || patientId.isBlank() || uiState.consentClinicianId.isBlank()) {
            uiState = uiState.copy(error = "Patient and clinician IDs are required")
            return
        }

        viewModelScope.launch {
            runCatching {
                repository.grantConsent(
                    token = token,
                    patientId = patientId,
                    clinicianUserId = uiState.consentClinicianId,
                    purpose = uiState.consentPurpose,
                )
                addActivity("Granted consent for ${uiState.consentClinicianId}")
                loadConsents()
            }.onFailure { throwable ->
                uiState = uiState.copy(error = throwable.message ?: "Grant consent failed")
                addActivity("Grant failed: ${throwable.message}")
            }
        }
    }

    fun revokeConsent() {
        val token = uiState.token
        val user = uiState.user ?: return
        val patientId = if (user.role == "patient") user.patientId ?: "" else uiState.selectedPatientId

        if (token.isBlank() || patientId.isBlank() || uiState.consentClinicianId.isBlank()) {
            uiState = uiState.copy(error = "Patient and clinician IDs are required")
            return
        }

        viewModelScope.launch {
            runCatching {
                repository.revokeConsent(
                    token = token,
                    patientId = patientId,
                    clinicianUserId = uiState.consentClinicianId,
                )
                addActivity("Revoked consent for ${uiState.consentClinicianId}")
                loadConsents()
            }.onFailure { throwable ->
                uiState = uiState.copy(error = throwable.message ?: "Revoke consent failed")
                addActivity("Revoke failed: ${throwable.message}")
            }
        }
    }

    private fun addActivity(message: String) {
        val timestamp = java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.US).format(java.util.Date())
        uiState = uiState.copy(activity = listOf("[$timestamp] $message") + uiState.activity.take(120))
    }
}
