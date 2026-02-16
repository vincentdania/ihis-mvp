import "@fastify/jwt";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: {
      sub: string;
      role: "admin" | "clinician" | "patient";
      patientId?: string;
    };
    user: {
      sub: string;
      role: "admin" | "clinician" | "patient";
      patientId?: string;
    };
  }
}
