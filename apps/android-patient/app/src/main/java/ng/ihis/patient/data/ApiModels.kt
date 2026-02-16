package ng.ihis.patient.data

import com.squareup.moshi.Json

data class LoginRequest(
    val email: String,
    val password: String,
)

data class SessionUser(
    val id: String,
    val email: String,
    val role: String,
    @Json(name = "patientId")
    val patientId: String? = null,
)

data class LoginResponse(
    @Json(name = "accessToken")
    val accessToken: String,
    val user: SessionUser,
)

data class MeResponse(
    val user: SessionUser,
)

data class PatientSummary(
    @Json(name = "patientId")
    val patientId: String,
    @Json(name = "fullName")
    val fullName: String,
    val gender: String? = null,
    val birthDate: String? = null,
    val phone: String? = null,
    @Json(name = "lastUpdatedAt")
    val lastUpdatedAt: String,
)

data class PatientsResponse(
    val patients: List<PatientSummary>,
)

data class TimelineEntry(
    val resourceType: String,
    val resourceId: String,
    val version: Int,
    val recordedAt: String,
    val resource: Map<String, Any?>,
)

data class TimelineResponse(
    val patientId: String,
    val entries: List<TimelineEntry>,
)

data class ConsentRow(
    @Json(name = "patient_id")
    val patientId: String,
    @Json(name = "clinician_user_id")
    val clinicianUserId: String,
    val purpose: String,
    val status: String,
    @Json(name = "end_at")
    val endAt: String? = null,
    @Json(name = "updated_by")
    val updatedBy: String,
    @Json(name = "updated_at")
    val updatedAt: String,
)

data class ConsentsResponse(
    val patientId: String,
    val consents: List<ConsentRow>,
)

data class GrantConsentRequest(
    val patientId: String,
    val clinicianUserId: String,
    val purpose: String,
)

data class RevokeConsentRequest(
    val patientId: String,
    val clinicianUserId: String,
)
