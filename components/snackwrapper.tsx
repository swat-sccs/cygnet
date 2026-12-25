'use client'
import { submitData } from '@/app/actions';
import { SnackbarProvider } from '@swat-sccs/react-simple-snackbar';
import SettingsForm from './settingsform';
import { StudentOverlay } from '@prisma/client';
import { useActionState } from 'react';
import { MAX_PHOTO_BYTES, PHOTO_TOO_BIG } from '@/lib/limits';

const initialState = {
    message: "",
};

/** Next.js rejects very large uploads with an error page, so stop them before they are sent. */
async function save(previous: { message: string }, formData: FormData) {
    const photo = formData.get("picFile");
    if (photo instanceof File && photo.size > MAX_PHOTO_BYTES) return { message: PHOTO_TOO_BIG };
    return submitData(previous, formData);
}

export default function SnackbarWrapper({ user_data }: { user_data: StudentOverlay }) {

    // useFormStatus only works inside the <form>; useActionState knows when
    // the submission is in flight.
    const [state, formAction, pending] = useActionState(save, initialState);

    return (
        <SnackbarProvider>
            <form action={formAction}>
                <SettingsForm inData={user_data} pending={pending} state={state} />
            </form>
        </SnackbarProvider>
    )
}