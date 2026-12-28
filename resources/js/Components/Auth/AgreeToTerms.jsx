import { useState } from 'react';
import { AuthCheck } from '@okjt/dashboard';
import LegalDialog from '@/Components/Common/LegalDialog';

/** "I agree to the Terms & Conditions and Privacy Policy", both of which can be read from here. */
export default function AgreeToTerms({ onChange, ...props }) {
    const [doc, setDoc] = useState(null);
    const open = (name) => (e) => {
        e.preventDefault();
        setDoc(name);
    };

    return (
        <>
            <AuthCheck {...props} onChange={(e) => onChange(e.target.checked)}>
                I agree to the <button type="button" className="tfe-auth-link" onClick={open('terms')}>Terms &amp; Conditions</button>{' '}
                and <button type="button" className="tfe-auth-link" onClick={open('privacy')}>Privacy Policy</button>
            </AuthCheck>
            <LegalDialog doc={doc} onChange={setDoc} />
        </>
    );
}
