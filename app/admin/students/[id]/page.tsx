import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/permissions";
import { getAdminStudentVerificationById, getStudentDocumentSignedUrl } from "@/lib/data/admin/students";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { StudentDecisionControls } from "@/components/admin/student-decision-controls";

export default async function AdminStudentDetailPage({ params }: { params: { id: string } }) {
  await requirePermission("students.read");
  const verification = await getAdminStudentVerificationById(params.id);
  if (!verification) notFound();

  const documentUrl = verification.document_path
    ? await getStudentDocumentSignedUrl(verification.document_path)
    : null;

  return (
    <main className="space-y-6">
      <div>
        <h1 className="break-words text-xl font-semibold text-navy-950">{verification.full_name}</h1>
        <p className="break-words text-sm text-slate-500">{verification.institution}</p>
      </div>

      <section aria-label="Student verification details and decision" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <div className="space-y-2 break-words text-sm text-slate-600">
            <p>
              <span className="font-medium text-navy-950">Student ID:</span> <span className="break-all">{verification.student_id_number}</span>
            </p>
            <p>
              <span className="font-medium text-navy-950">Phone:</span> {verification.phone ? <a href={`tel:${verification.phone}`} className="inline-flex min-h-11 items-center text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">{verification.phone}</a> : "Not supplied"}
            </p>
            <p>
              <span className="font-medium text-navy-950">Email:</span> {verification.email ? <a href={`mailto:${verification.email}`} className="inline-flex min-h-11 max-w-full items-center break-all text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">{verification.email}</a> : "Not supplied"}
            </p>
            <p>
              <span className="font-medium text-navy-950">Submitted:</span>{" "}
              {new Date(verification.created_at).toLocaleString("en-MW", { timeZone: "Africa/Blantyre" })}
            </p>
          </div>

          {verification.document_path ? (
            documentUrl ? (
              <a href={documentUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-brand-700 underline-offset-4 transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
                View submitted document (link expires in 5 minutes)
              </a>
            ) : (
              <p className="mt-3 text-sm text-status-danger">Could not generate a document link.</p>
            )
          ) : (
            <p role="status" className="mt-3 text-sm text-slate-500">No document was submitted.</p>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Decision</CardTitle>
          </CardHeader>
          <StudentDecisionControls verificationId={verification.id} status={verification.status} />
        </Card>
      </section>
    </main>
  );
}
