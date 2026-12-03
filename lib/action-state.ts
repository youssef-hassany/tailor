// What server actions return to forms using useActionState.
export type ActionState =
  | {
      ok?: boolean;
      error?: string;
      fieldErrors?: Record<string, string[] | undefined>;
    }
  | undefined;

export type FormAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;
