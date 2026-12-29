<x-mail::message>
# You’re invited

{{ $inviter }} has invited you to help run The Football Experience.

@if ($note)
<x-mail::panel>
{{ $note }}
</x-mail::panel>
@endif

<x-mail::button :url="$link">
Open the invitation
</x-mail::button>

If you weren’t expecting this, you can ignore this email.
</x-mail::message>
