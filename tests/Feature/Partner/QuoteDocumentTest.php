<?php

namespace Tests\Feature\Partner;

use App\Models\Budget;
use App\Models\Listing;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** A quote's document is for its fan, its partner and admins (Dec 2026). */
class QuoteDocumentTest extends TestCase
{
    use RefreshDatabase;

    private User $partner;

    private User $fan;

    private Budget $budget;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Storage::fake('local');

        $this->partner = User::factory()->partner()->create(['partner_type' => 'travel_agent']);
        $this->fan = User::factory()->create();
        $listing = Listing::factory()->create(['publisher_type' => User::class, 'publisher_id' => $this->partner->id]);
        $this->budget = Budget::create([
            'user_id' => $this->fan->id, 'listing_id' => $listing->id, 'name' => 'Trip', 'total_cost' => 1000,
            'match_ids' => [], 'accommodation_level' => 'standard', 'flight_class' => 'economy', 'breakdown' => [],
            'nights' => 3, 'is_active' => true, 'partner_status' => 'pending', 'tournament_id' => 'afcon_2027', 'currency' => 'USD',
        ]);
    }

    public function test_it_is_stored_privately_and_only_the_right_people_get_it(): void
    {
        $url = route('budgets.document', $this->budget);
        $this->actingAs($this->fan)->get($url)->assertNotFound(); // none attached yet

        $this->actingAs($this->partner)->put(route('partner.requests.update', $this->budget), [
            'partner_cost' => 900, 'partner_breakdown' => '{}', 'partner_notes' => 'ok', 'status' => 'approved',
            'document' => UploadedFile::fake()->create('quote for Jane.pdf', 20, 'application/pdf'),
        ])->assertSessionHasNoErrors();

        $path = $this->budget->fresh()->partner_document;
        Storage::disk('local')->assertExists($path);
        $this->assertSame([], Storage::disk('public')->allFiles());

        foreach ([$this->fan, $this->partner, User::factory()->create(['is_admin' => true])] as $allowed) {
            $this->actingAs($allowed)->get($url)->assertOk()
                ->assertDownload($this->budget->reference_id.'-quote.pdf');
        }
        foreach ([User::factory()->create(), User::factory()->partner()->create(['partner_type' => 'travel_agent'])] as $refused) {
            $this->actingAs($refused)->get($url)->assertNotFound();
        }
        auth()->logout();
        $this->get($url)->assertRedirect('/login');

        $plans = $this->actingAs($this->fan)->get(route('fan.itineraries'))->viewData('page')['props']['itineraries'];
        $this->assertSame($url, $plans[0]['document_url']);
    }

    public function test_documents_already_public_are_moved_and_still_open(): void
    {
        Storage::disk('public')->put('documents/partner/1_old.pdf', 'pdf');
        Storage::disk('public')->put('posts/a.jpg', 'x');
        $this->budget->update(['partner_document' => 'documents/partner/1_old.pdf']);

        $this->artisan('tfe:move-quote-documents')->assertSuccessful();
        $this->artisan('tfe:move-quote-documents')->assertSuccessful();

        $this->assertSame(['posts/a.jpg'], Storage::disk('public')->allFiles());
        $this->actingAs($this->fan)->get(route('budgets.document', $this->budget))->assertOk();
    }
}
