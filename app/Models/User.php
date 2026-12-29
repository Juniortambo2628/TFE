<?php

namespace App\Models;

use App\AdminTeam\AdminWorkspace;
use App\Support\SafeMail;
use Database\Factories\UserFactory;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;
use Laravel\Passkeys\Contracts\PasskeyUser;
use Laravel\Passkeys\PasskeyAuthenticatable;
use Okjt\Kit\Workspace\HasWorkspaceRoles;

class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, PasskeyAuthenticatable;

    use HasWorkspaceRoles {
        roleIn as private storedRoleIn;
        setRoleIn as private storeRoleIn;
    }

    protected static function booted(): void
    {
        // Made an admin again later, they do not get their old role back.
        static::updated(function (User $user) {
            if ($user->wasChanged('is_admin') && ! $user->is_admin) {
                DB::table('workspace_members')->where('user_id', $user->id)->delete();
            }
        });
    }

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'first_name',
        'last_name',
        'email',
        'password',
        'team_support',
        'bio',
        'marketing_consent',
        'terms_agreed',
        'registration_completed',
        'status',
        'is_partner',
        'account_type',
        'partner_type',
        'verification_status',
        'services_offered',
        'privacy_consent',
        'privacy_consent_at',
        'cover_image',
        'community_consent',
        'google_id',
        'avatar',
        'is_admin',
        'company_name',
    ];

    /**
     * Send the verification link, reporting a mail-server failure instead of
     * throwing it. Returns whether the mail went out. Sign-up calls this
     * through the Registered listener, which ignores the result, so a down
     * mail server no longer turns a successful sign-up into a 500.
     */
    public function sendEmailVerificationNotification(): bool
    {
        return SafeMail::attempt(fn () => $this->notify(new VerifyEmail));
    }

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
        'google_id',
        ...self::PRIVATE,
    ];

    /**
     * Personal details: for the person themselves and for admins, never sent
     * along when a user is attached to a message, post or listing (Dec 2026).
     * `google_id` is left out because no page needs it at all.
     *
     * A new column goes here or in UserPrivacyTest's list of public ones;
     * the test fails until it is in one of the two.
     */
    public const PRIVATE = [
        'email',
        'email_verified_at',
        'first_name',
        'last_name',
        'is_admin',
        'status',
        'registration_completed',
        'terms_agreed',
        'marketing_consent',
        'community_consent',
        'privacy_consent',
        'privacy_consent_at',
        'last_active_at',
        'current_module',
        'current_path',
        'invited_by',
        'invite_accepted_at',
    ];

    /**
     * The attributes that should be cast.
     *
     * @var array<string, string>
     */
    protected $casts = [
        'email_verified_at' => 'datetime',
        'password' => 'hashed',
        'marketing_consent' => 'boolean',
        'is_partner' => 'boolean',
        'is_admin' => 'boolean',
        'services_offered' => 'array',
        'privacy_consent' => 'boolean',
        'privacy_consent_at' => 'datetime',
        'community_consent' => 'boolean',
        'last_active_at' => 'datetime',
        'invite_accepted_at' => 'datetime',
    ];

    public function profile()
    {
        return $this->hasOne(Profile::class);
    }

    /**
     * The organisation behind an institution account — only institutions
     * have one (Sprint 62).
     */
    public function institutionProfile()
    {
        return $this->hasOne(InstitutionProfile::class);
    }

    /**
     * The four kinds of account, each person in exactly one. The admin's
     * counts, charts and filters all read this, so they cannot disagree.
     */
    public const KINDS = ['fan', 'partner', 'institution', 'admin'];

    public function scopeOfKind(Builder $query, string $kind): Builder
    {
        return match ($kind) {
            'admin' => $query->where('is_admin', true),
            'partner' => $query->where('is_admin', false)->where('is_partner', true),
            'institution' => $query->where('is_admin', false)->where('is_partner', false)->where('account_type', 'institution'),
            'fan' => $query->where('is_admin', false)->where('is_partner', false)->where('account_type', '!=', 'institution'),
        };
    }

    /** One of KINDS. */
    public function kind(): string
    {
        return match (true) {
            (bool) $this->is_admin => 'admin',
            (bool) $this->is_partner => 'partner',
            $this->isInstitution() => 'institution',
            default => 'fan',
        };
    }

    /**
     * What this person may do in the admin: owner, editor or viewer; null for
     * anyone who is not an admin. `is_admin` is the gate and the stored role
     * only narrows it, so an admin with none is an owner, as every admin was
     * before there were roles (Dec 2026).
     */
    public function roleIn(Model|int $workspace): ?string
    {
        return $this->is_admin ? ($this->storedRoleIn($workspace) ?? 'owner') : null;
    }

    /** Give them a role in the admin, which makes them an admin. */
    public function setRoleIn(Model|int $workspace, string $role): void
    {
        $this->storeRoleIn($workspace, $role);
        $this->forceFill(['is_admin' => true])->save();
    }

    public function adminRole(): ?string
    {
        return $this->roleIn(AdminWorkspace::ID);
    }

    /** May decide who else is an admin, and change another admin's account. */
    public function isAdminOwner(): bool
    {
        return $this->adminRole() === 'owner';
    }

    /** An admin who may change things: not a viewer. */
    public function canEditAdmin(): bool
    {
        return in_array($this->adminRole(), ['owner', 'editor'], true);
    }

    /**
     * Whether this account represents an organisation rather than a person.
     *
     * Read the COLUMN, never the presence of the profile row: a profile that
     * failed to save would silently demote a school back to a fan, and the
     * group surfaces would 403 with nothing to explain why.
     */
    public function isInstitution(): bool
    {
        return $this->account_type === 'institution';
    }

    /**
     * The ONE institution payload — the group dashboard, the trip planner's
     * declaration prefill, and anything added later all read this shape.
     *
     * It spans both tables on purpose: the organisation's details live on
     * the profile, its official's name and email live on `users`, and a
     * second copy of either is how the two come to disagree.
     *
     * Null for an individual account, and for an institution whose profile
     * somehow did not save — callers must treat absence as "no defaults",
     * never as an error.
     */
    public function institutionPayload(): ?array
    {
        $profile = $this->institutionProfile;

        if (! $this->isInstitution() || ! $profile) {
            return null;
        }

        return [
            'institution_name' => $profile->institution_name,
            'institution_type' => $profile->institution_type,
            'type_label' => $profile->typeLabel(),
            'location' => $profile->location(),
            'verification_status' => $profile->verification_status,
            'is_verified' => $profile->isVerified(),
            'official_name' => trim($this->first_name.' '.$this->last_name),
            'official_role' => $profile->official_role,
            'official_email' => $this->email,
            'official_phone' => $profile->contact_phone,
        ];
    }

    /**
     * Partner-hub branded profile — only partner users have one.
     * Nullable relation; controllers that need it should firstOrCreate.
     */
    public function partnerProfile()
    {
        return $this->hasOne(PartnerProfile::class);
    }

    public function securitySetting()
    {
        return $this->hasOne(UserSecuritySetting::class);
    }

    public function receivedMessages()
    {
        return $this->hasMany(Message::class, 'user_id');
    }

    public function sentMessages()
    {
        return $this->hasMany(Message::class, 'sender_id');
    }

    public function posts()
    {
        return $this->hasMany(Post::class);
    }

    public function predictions()
    {
        return $this->hasMany(Prediction::class);
    }

    /**
     * The fan's tribe membership rows — lets a listing resolve "am I in this
     * tribe?" for every tribe in one query instead of one per card.
     */
    public function tribeMemberships()
    {
        return $this->hasMany(TribeMember::class);
    }

    public function followers()
    {
        return $this->hasMany(Follow::class, 'following_id');
    }

    public function savingsGoals()
    {
        return $this->hasMany(SavingsGoal::class);
    }

    public function loanApplications()
    {
        return $this->hasMany(LoanApplication::class);
    }

    public function bookings()
    {
        return $this->hasMany(Booking::class);
    }

    public function eventRsvps()
    {
        return $this->hasMany(EventRsvp::class);
    }

    public function tribes()
    {
        return $this->belongsToMany(Tribe::class, 'tribe_members')
            ->withPivot('role', 'joined_at');
    }

    /**
     * Determine if the user has verified their email address.
     *
     * @return bool
     */
    public function hasVerifiedEmail()
    {
        if (app()->environment('local')) {
            return true;
        }

        return ! is_null($this->email_verified_at);
    }
}
