'use client'
import { submitData } from '@/app/actions';
import { SnackbarProvider } from '@swat-sccs/react-simple-snackbar';
import SettingsForm from './settingsform';
import { StudentOverlay } from '@prisma/client';
import { startTransition, useActionState, useEffect, useRef } from 'react';
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG } from '@/lib/limits';

type SaveState = { message: string, saved?: boolean };

const initialState: SaveState = {
    message: "",
};

/** Next.js rejects very large uploads with an error page, so stop them before they are sent. */
async function save(previous: SaveState, formData: FormData): Promise<SaveState> {
    const photo = formData.get("picFile");
    if (photo instanceof File && photo.size > MAX_PHOTO_BYTES) return { message: PHOTO_TOO_BIG };
    try {
        return await submitData(previous, formData);
    } catch (error) {
        // Left uncaught, this would replace the page, and the edits with it.
        console.error(error);
        return { message: "Couldn't save. Check your connection and try again." };
    }
}

export default function SnackbarWrapper({ user_data }: { user_data: StudentOverlay }) {

    // useFormStatus only works inside the <form>; useActionState knows when
    // the submission is in flight.
    const [state, formAction, pending] = useActionState(save, initialState);
    const form = useRef<HTMLFormElement>(null);

    // A saved photo doesn't need to be sent again with the next change.
    useEffect(() => {
        const photo = form.current?.elements.namedItem("picFile");
        if (state.saved && photo instanceof HTMLInputElement) photo.value = "";
    }, [state]);

    return (
        <SnackbarProvider>
            <form
                ref={form}
                action={formAction}
                onSubmit={(event) => {
                    // React empties the file input after a plain `action`, so a photo
                    // picked before a refused save would be left out of the next one.
                    event.preventDefault();
                    const formData = new FormData(event.currentTarget);
                    startTransition(() => formAction(formData));
                }}
            >
                <SettingsForm inData={user_data} pending={pending} state={state} />
            </form>
        </SnackbarProvider>
    )
}
