package ng.ihis.patient.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.viewModel
import ng.ihis.patient.data.PatientSummary
import ng.ihis.patient.data.TimelineEntry

private data class Preset(val label: String, val email: String, val password: String)

private val quickPresets = listOf(
    Preset("Admin", "admin@ihis.ng", "Admin123!"),
    Preset("Deborah", "patient.deborah@ihis.ng", "Deborah123!"),
    Preset("Amina", "patient.amina@ihis.ng", "Amina123!"),
    Preset("Emeka", "patient.emeka@ihis.ng", "Emeka123!"),
    Preset("Kano Clinician", "clinician.kano@ihis.ng", "KanoClinician123!"),
)

@Composable
fun IhisApp(viewModel: IhisViewModel = viewModel()) {
    val state = viewModel.uiState

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFFF3F8FC)),
    ) {
        if (state.user == null) {
            LoginScreen(state = state, viewModel = viewModel)
        } else {
            DashboardScreen(state = state, viewModel = viewModel)
        }
    }
}

@Composable
private fun LoginScreen(state: IhisUiState, viewModel: IhisViewModel) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = "INTEROPERABLE HEALTH INFORMATION SYSTEM",
            style = MaterialTheme.typography.labelLarge,
            color = Color(0xFF006FB9),
        )
        Text(
            text = "IHIS Patient App",
            style = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Bold,
        )

        Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(text = "Quick Presets", style = MaterialTheme.typography.titleMedium)
                LazyColumn(modifier = Modifier.height(180.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(quickPresets) { preset ->
                        TextButton(onClick = { viewModel.usePreset(preset.email, preset.password) }) {
                            Text(text = preset.label)
                        }
                    }
                }

                OutlinedTextField(
                    value = state.email,
                    onValueChange = viewModel::setEmail,
                    label = { Text("Email") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )

                OutlinedTextField(
                    value = state.password,
                    onValueChange = viewModel::setPassword,
                    label = { Text("Password") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )

                Button(
                    onClick = viewModel::login,
                    enabled = !state.isLoading,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(if (state.isLoading) "Signing In..." else "Sign In")
                }

                if (state.error != null) {
                    Text(text = state.error, color = Color(0xFFB42318))
                }
            }
        }

        ActivityLog(state.activity)
    }
}

@Composable
private fun DashboardScreen(state: IhisUiState, viewModel: IhisViewModel) {
    val user = state.user ?: return
    val canBrowsePatients = user.role == "admin" || user.role == "clinician"
    val canManageConsent = user.role == "admin" || user.role == "patient"
    val activePatientId = if (user.role == "patient") user.patientId ?: "" else state.selectedPatientId

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "${user.email} (${user.role})",
                        style = MaterialTheme.typography.titleMedium,
                        modifier = Modifier.weight(1f),
                    )
                    TextButton(onClick = viewModel::logout) { Text("Logout") }
                }
                Text(
                    text = "Active patient: ${if (activePatientId.isBlank()) "Not selected" else activePatientId}",
                    style = MaterialTheme.typography.bodyMedium,
                    color = Color(0xFF4D647A),
                )
            }
        }

        if (canBrowsePatients) {
            PatientExplorer(state = state, viewModel = viewModel)
        }

        if (user.role == "patient") {
            Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Patient Access", style = MaterialTheme.typography.titleMedium)
                    Text("Your patient ID: ${user.patientId}")
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = viewModel::loadTimeline) { Text("Load Timeline") }
                        Button(onClick = viewModel::loadConsents) { Text("Load Consents") }
                    }
                }
            }
        } else {
            Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Patient Actions", style = MaterialTheme.typography.titleMedium)
                    if (user.role == "admin") {
                        OutlinedTextField(
                            value = state.selectedPatientId,
                            onValueChange = viewModel::setSelectedPatientId,
                            label = { Text("Patient ID") },
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = viewModel::loadTimeline) { Text("Load Timeline") }
                        Button(onClick = viewModel::loadConsents) { Text("Load Consents") }
                    }
                }
            }
        }

        if (canManageConsent) {
            ConsentPanel(state = state, viewModel = viewModel, isAdmin = user.role == "admin")
        }

        TimelinePanel(entries = state.timeline)
        ConsentListPanel(consents = state.consents)

        if (state.error != null) {
            Text(text = state.error, color = Color(0xFFB42318))
        }

        ActivityLog(state.activity)
    }
}

@Composable
private fun PatientExplorer(state: IhisUiState, viewModel: IhisViewModel) {
    Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Patient Explorer", style = MaterialTheme.typography.titleMedium)

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = state.patientSearch,
                    onValueChange = viewModel::setSearch,
                    label = { Text("Search") },
                    modifier = Modifier.weight(1f),
                    singleLine = true,
                )
                Button(onClick = viewModel::refreshPatients) { Text("Search") }
            }

            LazyColumn(modifier = Modifier.height(180.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                items(state.patients, key = { it.patientId }) { patient ->
                    PatientRow(patient = patient, onClick = { viewModel.selectPatient(patient) })
                }
            }
        }
    }
}

@Composable
private fun PatientRow(patient: PatientSummary, onClick: () -> Unit) {
    Card(onClick = onClick, colors = CardDefaults.cardColors(containerColor = Color(0xFFF8FCFF))) {
        Column(modifier = Modifier.padding(10.dp)) {
            Text(text = patient.fullName, fontWeight = FontWeight.SemiBold)
            Text(text = patient.patientId, style = MaterialTheme.typography.bodySmall, color = Color(0xFF4D647A))
        }
    }
}

@Composable
private fun ConsentPanel(state: IhisUiState, viewModel: IhisViewModel, isAdmin: Boolean) {
    Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Consent Management", style = MaterialTheme.typography.titleMedium)

            if (isAdmin) {
                OutlinedTextField(
                    value = state.selectedPatientId,
                    onValueChange = viewModel::setSelectedPatientId,
                    label = { Text("Patient ID") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                )
            }

            OutlinedTextField(
                value = state.consentClinicianId,
                onValueChange = viewModel::setConsentClinicianId,
                label = { Text("Clinician User ID") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
            )

            OutlinedTextField(
                value = state.consentPurpose,
                onValueChange = viewModel::setConsentPurpose,
                label = { Text("Purpose") },
                modifier = Modifier.fillMaxWidth(),
            )

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = viewModel::grantConsent) { Text("Grant") }
                Button(onClick = viewModel::revokeConsent) { Text("Revoke") }
                TextButton(onClick = viewModel::loadConsents) { Text("Refresh") }
            }
        }
    }
}

@Composable
private fun TimelinePanel(entries: List<TimelineEntry>) {
    Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Timeline", style = MaterialTheme.typography.titleMedium)

            if (entries.isEmpty()) {
                Text("No timeline records loaded.", color = Color(0xFF4D647A))
            } else {
                entries.forEach { entry ->
                    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFF8FCFF))) {
                        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text("${entry.resourceType} • ${entry.resourceId}", fontWeight = FontWeight.SemiBold)
                            Text(
                                text = extractTimelineText(entry),
                                maxLines = 3,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = entry.recordedAt,
                                style = MaterialTheme.typography.bodySmall,
                                color = Color(0xFF4D647A),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ConsentListPanel(consents: List<ng.ihis.patient.data.ConsentRow>) {
    Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Consent Records", style = MaterialTheme.typography.titleMedium)

            if (consents.isEmpty()) {
                Text("No consent records loaded.", color = Color(0xFF4D647A))
            } else {
                consents.forEach { consent ->
                    Card(colors = CardDefaults.cardColors(containerColor = Color(0xFFF8FCFF))) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(consent.clinicianUserId, fontWeight = FontWeight.SemiBold)
                                Text(consent.purpose, style = MaterialTheme.typography.bodySmall)
                            }

                            val statusColor = if (consent.status == "active") Color(0xFF067647) else Color(0xFFB42318)
                            Text(consent.status.uppercase(), color = statusColor, style = MaterialTheme.typography.labelMedium)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ActivityLog(items: List<String>) {
    Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Activity Log", style = MaterialTheme.typography.titleMedium)
            LazyColumn(modifier = Modifier.height(160.dp)) {
                items(items.take(40)) { line ->
                    Text(line, style = MaterialTheme.typography.bodySmall)
                    Spacer(modifier = Modifier.height(4.dp))
                }
            }
        }
    }
}

private fun extractTimelineText(entry: TimelineEntry): String {
    return when (entry.resourceType) {
        "Encounter" -> {
            val reasonList = entry.resource["reasonCode"] as? List<Map<String, Any?>>
            reasonList?.firstOrNull()?.get("text") as? String ?: "Encounter"
        }

        "MedicationStatement" -> {
            val medication = entry.resource["medicationCodeableConcept"] as? Map<String, Any?>
            val medicationText = medication?.get("text") as? String ?: "Medication"
            val dosage = entry.resource["dosage"] as? List<Map<String, Any?>>
            val dosageText = dosage?.firstOrNull()?.get("text") as? String
            if (dosageText.isNullOrBlank()) medicationText else "$medicationText. $dosageText"
        }

        "Immunization" -> {
            val vaccine = entry.resource["vaccineCode"] as? Map<String, Any?>
            vaccine?.get("text") as? String ?: "Immunization"
        }

        else -> entry.resourceType
    }
}
