import TfeModal from '@/Components/Common/TfeModal';
import { TermsOfService, PrivacyPolicy, CookiePolicy } from '@/Components/LegalDocs';

const TABS = [
    { id: 'privacy', label: 'Privacy Policy', icon: 'fas fa-shield-alt', content: <PrivacyPolicy /> },
    { id: 'terms', label: 'Terms of Service', icon: 'fas fa-file-contract', content: <TermsOfService /> },
    { id: 'cookies', label: 'Cookie Policy', icon: 'fas fa-cookie-bite', content: <CookiePolicy /> },
];

/**
 * The legal documents, readable from every form that asks someone to agree to
 * them. `doc` is the open tab ('privacy' | 'terms' | 'cookies'), null = closed.
 */
export default function LegalDialog({ doc, onChange }) {
    return (
        <TfeModal
            open={doc !== null}
            onClose={() => onChange(null)}
            title="Legal Documents"
            label="Compliance"
            activeTab={doc || 'privacy'}
            onTabChange={onChange}
            tabs={TABS}
        />
    );
}
