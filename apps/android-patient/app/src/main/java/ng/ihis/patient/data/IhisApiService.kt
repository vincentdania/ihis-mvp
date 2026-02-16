package ng.ihis.patient.data

import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

interface IhisApiService {
    @POST("auth/login")
    suspend fun login(@Body request: LoginRequest): LoginResponse

    @GET("auth/me")
    suspend fun me(@Header("Authorization") bearerToken: String): MeResponse

    @GET("patients")
    suspend fun listPatients(
        @Header("Authorization") bearerToken: String,
        @Query("q") query: String? = null,
    ): PatientsResponse

    @GET("patients/{patientId}/timeline")
    suspend fun timeline(
        @Header("Authorization") bearerToken: String,
        @Path("patientId") patientId: String,
    ): TimelineResponse

    @GET("consents/{patientId}")
    suspend fun consents(
        @Header("Authorization") bearerToken: String,
        @Path("patientId") patientId: String,
    ): ConsentsResponse

    @POST("consents/grant")
    suspend fun grantConsent(
        @Header("Authorization") bearerToken: String,
        @Body request: GrantConsentRequest,
    ): Map<String, Any?>

    @POST("consents/revoke")
    suspend fun revokeConsent(
        @Header("Authorization") bearerToken: String,
        @Body request: RevokeConsentRequest,
    ): Map<String, Any?>
}
