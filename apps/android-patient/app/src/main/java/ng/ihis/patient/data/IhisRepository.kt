package ng.ihis.patient.data

import com.squareup.moshi.Moshi
import com.squareup.moshi.kotlin.reflect.KotlinJsonAdapterFactory
import ng.ihis.patient.BuildConfig
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.moshi.MoshiConverterFactory

class IhisRepository private constructor(
    private val api: IhisApiService,
) {
    suspend fun login(email: String, password: String): LoginResponse {
        return api.login(LoginRequest(email = email, password = password))
    }

    suspend fun me(token: String): MeResponse {
        return api.me("Bearer $token")
    }

    suspend fun listPatients(token: String, query: String?): PatientsResponse {
        return api.listPatients("Bearer $token", query?.takeIf { it.isNotBlank() })
    }

    suspend fun timeline(token: String, patientId: String): TimelineResponse {
        return api.timeline("Bearer $token", patientId)
    }

    suspend fun consents(token: String, patientId: String): ConsentsResponse {
        return api.consents("Bearer $token", patientId)
    }

    suspend fun grantConsent(token: String, patientId: String, clinicianUserId: String, purpose: String) {
        api.grantConsent(
            bearerToken = "Bearer $token",
            request = GrantConsentRequest(
                patientId = patientId,
                clinicianUserId = clinicianUserId,
                purpose = purpose,
            ),
        )
    }

    suspend fun revokeConsent(token: String, patientId: String, clinicianUserId: String) {
        api.revokeConsent(
            bearerToken = "Bearer $token",
            request = RevokeConsentRequest(
                patientId = patientId,
                clinicianUserId = clinicianUserId,
            ),
        )
    }

    companion object {
        fun create(): IhisRepository {
            val logger = HttpLoggingInterceptor().apply {
                level = HttpLoggingInterceptor.Level.BASIC
            }

            val client = OkHttpClient.Builder()
                .addInterceptor(logger)
                .build()

            val moshi = Moshi.Builder()
                .add(KotlinJsonAdapterFactory())
                .build()

            val retrofit = Retrofit.Builder()
                .baseUrl(BuildConfig.API_BASE_URL)
                .client(client)
                .addConverterFactory(MoshiConverterFactory.create(moshi))
                .build()

            return IhisRepository(retrofit.create(IhisApiService::class.java))
        }
    }
}
