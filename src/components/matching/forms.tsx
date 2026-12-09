"use client";

import { useActionState, useId } from "react";
import { expressInterestAction, postMessageAction } from "@/app/developpeurs/actions";
import { AccountForm, initialFormState, Submit, type FormState } from "@/components/account/form";

function MessageField({ label, hint, state }: { label: string; hint?: string; state: FormState }) {
  const id = useId();
  const error = state.errors?.message;
  const described = [hint && `${id}-aide`, error && `${id}-erreur`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="grid gap-1.5">
      <label className="font-semibold text-ink" htmlFor={id}>{label}</label>
      {hint && <small className="text-ink-3" id={`${id}-aide`}>{hint}</small>}
      <textarea
        aria-describedby={described}
        aria-invalid={error ? true : undefined}
        className="min-h-28 rounded-md border border-line-2 bg-white p-3 aria-[invalid=true]:border-danger"
        defaultValue={state.values?.message}
        id={id}
        maxLength={2000}
        name="message"
        required
      />
      {error && <small className="text-danger" id={`${id}-erreur`}>{error}</small>}
    </div>
  );
}

export function ExpressForm({ target, retour }: {
  target: { publicationId: string } | { token: string };
  retour: string;
}) {
  const [state, action] = useActionState(expressInterestAction, initialFormState);
  return (
    <AccountForm action={action} label="Se manifester" state={state}>
      {"token" in target
        ? <input name="token" type="hidden" value={target.token} />
        : <input name="publicationId" type="hidden" value={target.publicationId} />}
      <input name="retour" type="hidden" value={retour} />
      <MessageField
        hint="Présentez-vous et dites ce qui vous intéresse dans ce projet. Le porteur décide ensuite d’échanger ou non."
        label="Message de présentation" state={state}
      />
      <Submit>Se manifester</Submit>
    </AccountForm>
  );
}

export function MessageForm({ interestId, retour }: { interestId: string; retour: string }) {
  const [state, action] = useActionState(postMessageAction, initialFormState);
  return (
    <AccountForm action={action} label="Écrire un message" state={state}>
      <input name="interestId" type="hidden" value={interestId} />
      <input name="retour" type="hidden" value={retour} />
      <MessageField label="Votre message" state={state} />
      <Submit>Envoyer</Submit>
    </AccountForm>
  );
}
