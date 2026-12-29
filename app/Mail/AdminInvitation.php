<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** "Amina invited you to the TFE admin", with the link that opens it. */
class AdminInvitation extends Mailable
{
    public function __construct(public string $inviter, public string $link, public ?string $note = null) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "{$this->inviter} invited you to the TFE admin");
    }

    public function content(): Content
    {
        return new Content(markdown: 'emails.admin-invitation');
    }
}
