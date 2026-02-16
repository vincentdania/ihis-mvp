import { z } from "zod";

export const loginBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const fhirIdSchema = z.string().min(1).max(64).regex(/^[A-Za-z0-9\-.]{1,64}$/);

const patientReferenceSchema = z
  .string()
  .regex(/^Patient\/[A-Za-z0-9\-.]{1,64}$/)
  .transform((value) => value.replace("Patient/", ""));

export const patientResourceSchema = z.object({
  resourceType: z.literal("Patient"),
  id: fhirIdSchema.optional(),
  identifier: z
    .array(
      z.object({
        system: z.string().optional(),
        value: z.string().min(1),
      }),
    )
    .optional(),
  name: z
    .array(
      z.object({
        family: z.string().optional(),
        given: z.array(z.string()).optional(),
        text: z.string().optional(),
      }),
    )
    .min(1),
  telecom: z
    .array(
      z.object({
        system: z.enum(["phone", "email"]).optional(),
        value: z.string().min(1),
      }),
    )
    .optional(),
  gender: z.enum(["male", "female", "other", "unknown"]).optional(),
  birthDate: z.string().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/).optional(),
});

export const encounterResourceSchema = z.object({
  resourceType: z.literal("Encounter"),
  id: fhirIdSchema.optional(),
  status: z.enum(["planned", "in-progress", "onhold", "finished", "cancelled"]),
  class: z
    .object({
      code: z.string(),
    })
    .optional(),
  subject: z.object({
    reference: patientReferenceSchema,
  }),
  reasonCode: z
    .array(
      z.object({
        text: z.string().optional(),
      }),
    )
    .optional(),
});

export const medicationStatementResourceSchema = z.object({
  resourceType: z.literal("MedicationStatement"),
  id: fhirIdSchema.optional(),
  status: z.enum(["active", "completed", "entered-in-error", "intended", "stopped"]),
  subject: z.object({
    reference: patientReferenceSchema,
  }),
  medicationCodeableConcept: z
    .object({
      text: z.string().min(1),
    })
    .optional(),
  dosage: z
    .array(
      z.object({
        text: z.string().optional(),
      }),
    )
    .optional(),
});

export const immunizationResourceSchema = z.object({
  resourceType: z.literal("Immunization"),
  id: fhirIdSchema.optional(),
  status: z.enum(["completed", "entered-in-error", "not-done"]),
  vaccineCode: z.object({
    text: z.string().min(1),
  }),
  patient: z.object({
    reference: patientReferenceSchema,
  }),
  occurrenceDateTime: z.string().datetime(),
});

export const grantConsentBodySchema = z.object({
  patientId: fhirIdSchema,
  clinicianUserId: z.string().min(1),
  purpose: z.string().min(2).max(200).default("treatment"),
  endAt: z.string().datetime().optional(),
});

export const revokeConsentBodySchema = z.object({
  patientId: fhirIdSchema,
  clinicianUserId: z.string().min(1),
});

export const timelineQuerySchema = z.object({
  resourceType: z.enum(["Patient", "Encounter", "MedicationStatement", "Immunization"]).optional(),
});

export const auditQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(500).optional(),
  patientId: fhirIdSchema.optional(),
});

export const patientListQuerySchema = z.object({
  q: z.string().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});
