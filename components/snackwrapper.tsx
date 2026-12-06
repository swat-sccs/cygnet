'use client'
import { submitData } from '@/app/actions';
import { SnackbarProvider } from '@swat-sccs/react-simple-snackbar';
import SettingsForm from './settingsform';
import { StudentOverlay } from '@prisma/client';
import { useActionState } from 'react';

const initialState = {
    message: "",
};

export default function SnackbarWrapper({ user_data }: { user_data: StudentOverlay }) {

    // useFormStatus only works inside the <form>; useActionState knows when
    // the submission is in flight.
    const [state, formAction, pending] = useActionState(submitData, initialState);

    return (
        <SnackbarProvider>
            <form action={formAction}>
                <SettingsForm inData={user_data} pending={pending} state={state} />
            </form>
        </SnackbarProvider>
    )
}