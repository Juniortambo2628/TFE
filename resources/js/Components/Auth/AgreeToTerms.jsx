import { useState } from 'react';
import LegalDialog from '@/Components/Common/LegalDialog';
import { AuthCheck } from '@/Components/Auth/AuthPieces';

/** "I agree to the Terms & Conditions and Privacy Policy", both of which can be read from here. */
export default function AgreeToTerms(props) {
    const [doc, setDoc] = useState(null);
    const open = (name) => (e) => {
        e.preventDefault();
        setDoc(name);
    };

    return (
        <>
            <AuthCheck {...props}>
                I agree to the <button type="button" className="tfe-auth-link" onClick={open('terms')}>Terms &amp; Conditions</button>{' '}
                and <button type="button" className="tfe-auth-link" onClick={open('privacy')}>Privacy Policy</button>
            </AuthCheck>
            <LegalDialog doc={doc} onChange={setDoc} />
        </>
    );
}
