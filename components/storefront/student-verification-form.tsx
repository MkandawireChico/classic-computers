"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { submitStudentVerificationAction } from "./actions";
import { getOrCreateSubmissionKey, markSubmissionComplete, renewSubmissionKey } from "@/lib/client/submission-key";

export function StudentVerificationForm() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [institution, setInstitution] = useState("");
  const submissionKey = useRef<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    const formData = new FormData(event.currentTarget);
    const file = formData.get("document") as File | null;
    if (file && file.size > 0) {
      if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type)) {
        setError("Document must be a JPEG, PNG, or PDF.");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError("Document must be 5MB or smaller.");
        return;
      }
    }

    setError(null);
    setIsPending(true);

    try {
      submissionKey.current ??= getOrCreateSubmissionKey("student-verification");
      formData.set("submissionKey", submissionKey.current);
      formData.set("institution", institution === "Other" ? formData.get("otherInstitution")?.toString().trim() ?? "" : institution);

      const result = await submitStudentVerificationAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }

      try {
        markSubmissionComplete("student-verification");
      } catch (storageError) {
        console.warn("Student verification submission marker could not be saved:", storageError);
      }
      submissionKey.current = renewSubmissionKey("student-verification");
      setSubmitted(true);
      router.refresh();
    } catch {
      setError("We couldn't submit your application. Check your connection and try again.");
    } finally {
      setIsPending(false);
    }
  }

  if (submitted) {
    return (
      <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6" role="status" aria-live="polite">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-lg font-bold text-emerald-800" aria-hidden="true">✓</span>
          <div>
            <h3 className="font-bold text-emerald-950">Application submitted</h3>
            <p className="mt-1 text-sm leading-6 text-emerald-900">Your student details have been received. Our team will review your application and update its status in your account.</p>
          </div>
        </div>
        <Link href="/account/student-verification" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2">
          View verification status
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={isPending} className="space-y-6">\n      <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700">Student programme</p><h2 className="mt-1 text-xl font-bold tracking-tight text-navy-950">Verify your student status</h2><p className="mt-1 text-sm leading-6 text-slate-600">Submit your institution and student details. A supporting document is optional, but helps our team review your application.</p></header>
      {error ? <div role="alert" aria-live="assertive"><Alert variant="danger">{error}</Alert></div> : null}

      {/* Personal Information */}
      <div className="cc-form-section space-y-4">
        <div><p className="text-xs font-bold uppercase tracking-wide text-brand-700">01 · Contact</p><h3 className="mt-1 text-base font-bold tracking-tight text-navy-950">Personal information</h3></div>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="student-full-name" className="cc-form-label">
              Full name
            </label>
            <input
              id="student-full-name"
              name="fullName"
              required
              autoComplete="name"
              maxLength={120}
              className="cc-form-control"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="student-phone" className="cc-form-label">
              Phone number
            </label>
            <input
              id="student-phone"
              name="phone"
              type="tel"
              required
              autoComplete="tel"
              maxLength={30}
              className="cc-form-control"
            />
          </div>
        </div>
      </div>

      {/* Institution Information */}
      <div className="cc-form-section space-y-4">
        <div><p className="text-xs font-bold uppercase tracking-wide text-brand-700">02 · Institution</p><h3 className="mt-1 text-base font-bold tracking-tight text-navy-950">Institution details</h3></div>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="student-institution" className="cc-form-label">
              Institution name
            </label>
            <select
              id="student-institution"
              name="institution"
              required
              value={institution}
              onChange={(event) => setInstitution(event.target.value)}
              className="cc-form-control"
            >
              <option value="">Choose your institution</option>
              <option value="University of Malawi">University of Malawi</option>
              <option value="Malawi University of Business and Applied Sciences">Malawi University of Business and Applied Sciences (MUBAS)</option>
              <option value="Malawi University of Science and Technology">Malawi University of Science and Technology (MUST)</option>
              <option value="Mzuzu University">Mzuzu University</option>
              <option value="Lilongwe University of Agriculture and Natural Resources">Lilongwe University of Agriculture and Natural Resources (LUANAR)</option>
              <option value="Malawi College of Accountancy">Malawi College of Accountancy (MCA)</option>
              <option value="Other">Other institution</option>
            </select>
            {institution === "Other" ? (
              <input
                id="student-other-institution"
                name="otherInstitution"
                required
                maxLength={160}
                placeholder="Enter your institution name"
                className="cc-form-control mt-2"
              />
            ) : null}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="student-id-number" className="cc-form-label">
              Student ID number
            </label>
            <input
              id="student-id-number"
              name="studentIdNumber"
              required
              maxLength={80}
              className="cc-form-control"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="student-email" className="cc-form-label">
              Contact email
            </label>
            <input
              id="student-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              maxLength={254}
              className="cc-form-control"
            />
            <p className="mt-2 text-xs text-slate-500">
              Use an email address you check. A university-issued address is helpful but not required. Our team verifies your student status using your details and any supporting document.
            </p>
          </div>
        </div>
      </div>

      {/* Supporting Document */}
      <div className="cc-form-section space-y-4">
        <div><p className="text-xs font-bold uppercase tracking-wide text-brand-700">03 · Evidence</p><h3 className="mt-1 text-base font-bold tracking-tight text-navy-950">Supporting document (optional)</h3><p className="mt-1 text-sm text-slate-600">Upload a current student ID, registration letter or other document showing active student status.</p></div>
        <div className="space-y-1.5">
          <label htmlFor="student-document" className="cc-form-label">
            Upload document
          </label>
          <input
            id="student-document"
            name="document"
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            className="cc-form-control file:mr-4 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-800 hover:file:bg-brand-100"
          />
          <p className="mt-2 text-xs text-slate-500">
            JPEG, PNG, or PDF. Max 5MB. Kept private — only reviewed by authorized staff.
          </p>
        </div>
      </div>

      <div className="cc-form-submit-bar">
        <Button type="submit" isLoading={isPending} disabled={isPending} className="w-full rounded-xl">
          Submit for verification
        </Button>
      </div>
    </form>
  );
}
