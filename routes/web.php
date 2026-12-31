<?php

use App\AdminTeam\CommentController;
use App\AdminTeam\HistoryController;
use App\AdminTeam\TeamController;
use App\Helpers\DashboardHelper;
use App\Http\Controllers\Admin\AnnouncementsController;
use App\Http\Controllers\Admin\ContentController;
use App\Http\Controllers\Admin\ListingApprovalController;
use App\Http\Controllers\Admin\MediaController;
use App\Http\Controllers\Admin\MessagesController;
use App\Http\Controllers\Admin\PartnerController;
use App\Http\Controllers\Admin\SearchController;
use App\Http\Controllers\Admin\SettingsController;
use App\Http\Controllers\Admin\StoryController;
use App\Http\Controllers\Admin\TournamentController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\AnalyticsController;
use App\Http\Controllers\BudgetApiController;
use App\Http\Controllers\CommunityController;
use App\Http\Controllers\Fan\ActivityController;
use App\Http\Controllers\Fan\AdController;
use App\Http\Controllers\Fan\BankSavingsController;
use App\Http\Controllers\Fan\BookingPaymentController;
use App\Http\Controllers\Fan\BudgetController;
use App\Http\Controllers\Fan\CommunicationController;
use App\Http\Controllers\Fan\ContactController;
use App\Http\Controllers\Fan\DashboardController;
use App\Http\Controllers\Fan\EventController;
use App\Http\Controllers\Fan\FanStoreController;
use App\Http\Controllers\Fan\FeedController;
use App\Http\Controllers\Fan\FollowController;
use App\Http\Controllers\Fan\JourneyController;
use App\Http\Controllers\Fan\LoanApplicationController;
use App\Http\Controllers\Fan\MatchScheduleController;
use App\Http\Controllers\Fan\NotificationController;
use App\Http\Controllers\Fan\PackageController;
use App\Http\Controllers\Fan\PredictWinController;
use App\Http\Controllers\Fan\ProfileController;
use App\Http\Controllers\Fan\SavingsGoalController;
use App\Http\Controllers\Fan\SchoolGroupDeclarationController;
use App\Http\Controllers\Fan\SecurityController;
use App\Http\Controllers\Fan\ShareController;
use App\Http\Controllers\Fan\StoriesController;
use App\Http\Controllers\Fan\TextAlertsController;
use App\Http\Controllers\Fan\TicketController as FanTicketController;
use App\Http\Controllers\Fan\TicketOrderController as FanTicketOrderController;
use App\Http\Controllers\Fan\TribeController;
use App\Http\Controllers\Fan\VirtualCardController;
use App\Http\Controllers\Fan\WalletController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\LearningHubController;
use App\Http\Controllers\ListingShowController;
use App\Http\Controllers\MpesaCallbackController;
use App\Http\Controllers\NewsController;
use App\Http\Controllers\Partner\HospitalityController;
use App\Http\Controllers\Partner\ListingController;
use App\Http\Controllers\Partner\LoanReviewController;
use App\Http\Controllers\Partner\PricingController;
use App\Http\Controllers\Partner\TicketController as PartnerTicketController;
use App\Http\Controllers\PartnerHubController;
use App\Http\Controllers\PushSubscriptionController;
use App\Http\Controllers\QuoteDocumentController;
use App\Http\Controllers\RecordSearchController;
use App\Http\Controllers\SandboxBankController;
use App\Http\Controllers\SerpApiController;
use App\Http\Controllers\TripPlannerController;
use App\Http\Middleware\PublicPageCopy;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Okjt\Kit\Health\Health;
use Okjt\Kit\Http\Controllers\ClientErrorController;

Route::get('/', [HomeController::class, 'index'])->name('index');
// The comparison-period addresses (/v2 and /v2/...) redirect permanently to
// the plain pages, query kept, so links shared while the tester group
// compared the two designs keep working.
Route::get('/v2/{path?}', function (Request $request, ?string $path = null) {
    $query = $request->getQueryString();

    return redirect('/'.ltrim((string) $path, '/').($query ? "?{$query}" : ''), 301);
})->where('path', '.*')->name('v2.redirect');

Route::get('/for-{audience}', [HomeController::class, 'walkthrough'])
    ->where('audience', 'fans|partners|schools')
    ->name('walkthrough');

// News JSON API — consumed by the News section via the Ziggy route name
// (name kept as news.index so `route('news.index')` still resolves). Path
// moved under /api so the public /news page below can own the /news URL.
Route::get('/api/news', [NewsController::class, 'index'])->name('news.index');

Route::middleware(PublicPageCopy::class)->group(function () {
    // Public section pages — each mirrors the landing structure (header + the
    // section + footer) so the landing page stays light. Nav links point here.
    Route::get('/about', [HomeController::class, 'about'])->name('about');
    Route::get('/features', [HomeController::class, 'features'])->name('features');
    Route::get('/services', [HomeController::class, 'services'])->name('services');
    Route::get('/news', [HomeController::class, 'news'])->name('news');
    Route::get('/contact', [HomeController::class, 'contact'])->name('contact');
    Route::post('/contact', [HomeController::class, 'contactStore'])
        ->middleware('throttle:5,1,contact')->name('contact.store');

    // Public single-view tournament pages (recap for past, plan-your-trip for
    // upcoming). Reached by slug, e.g. /tournaments/afcon-2027.
    Route::get('/tournaments/{slug}', [HomeController::class, 'tournament'])->name('tournaments.show');

    // Public Partner directory + hub — no auth needed. Sprint 11 added
    // the index; the {slug} hub predates it.
    // Public community (Sprint 70): a tribe directory and a page per tribe —
    // description and counts only; posts and members stay behind sign-in.
    Route::get('/tribes', [CommunityController::class, 'index'])->name('community.tribes');
    Route::get('/tribes/{slug}', [CommunityController::class, 'show'])->name('community.tribes.show');
    Route::get('/tribes/{slug}/join', [CommunityController::class, 'join'])->name('community.tribes.join');

    Route::get('/partners', [PartnerHubController::class, 'index'])
        ->name('partners.index');
    Route::get('/partners/{slug}', [PartnerHubController::class, 'show'])
        ->name('partners.hub');

    // Learning Hub — open to everyone. See LearningHubController for why it is
    // not gated to registered schools.
    Route::get('/learn', [LearningHubController::class, 'index'])->name('learn.index');
    Route::get('/learn/{slug}', [LearningHubController::class, 'show'])->name('learn.show');
});

Route::get('/news/{category}', [NewsController::class, 'index'])->name('news.category');
Route::get('/news-categories', [NewsController::class, 'categories'])->name('news.categories');

// Web push (Nov 2026): opt in / out from a browser, and what a push shows.
// See App\Services\WebPushService for why pushes carry no payload.
Route::middleware(['auth', 'throttle:30,1,push'])->prefix('push')->name('push.')->group(function () {
    Route::post('/subscriptions', [PushSubscriptionController::class, 'store'])->name('subscriptions.store');
    Route::delete('/subscriptions', [PushSubscriptionController::class, 'destroy'])->name('subscriptions.destroy');
    Route::get('/latest', [PushSubscriptionController::class, 'latest'])->name('latest');
});

Route::get('/dashboard', function () {
    return DashboardHelper::redirectByRole();
})->middleware(['auth', 'verified'])->name('dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/profile', function () {
        return redirect()->route('fan.profile');
    })->name('profile.edit');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
    Route::post('/profile/privacy', function () {
        return redirect()->route('fan.profile');
    })->name('profile.privacy');
});

// The document attached to a quote: the fan's, its partner's or an admin's.
Route::middleware('auth')->get('/budgets/{budget}/document', QuoteDocumentController::class)->name('budgets.document');
Route::post('/analytics/track', [AnalyticsController::class, 'track'])
    ->middleware('throttle:60,1,analytics')->name('analytics.track');
// Browser error reports (Sprint 69). Throttled per IP: one broken page in a
// render loop must not fill the disk.
// Open a bell notification — any signed-in role (Sprint 70).
Route::middleware('auth')->get('/notifications/{id}/open', [NotificationController::class, 'open'])
    ->name('notifications.open');
// Opening the header's bell / envelope marks what they show as seen (Nov 2026).
Route::middleware(['auth', 'throttle:60,1,seen'])->group(function () {
    Route::post('/notifications/seen', [NotificationController::class, 'seen'])->name('notifications.seen');
    Route::post('/messages/seen', [NotificationController::class, 'messagesSeen'])->name('messages.seen');
});

Route::post('/client-errors', [ClientErrorController::class, 'store'])
    ->middleware('throttle:30,1,client-errors')
    ->name('client-errors.store');

// Safaricom's STK result (Nov 2026) — public, server-to-server, throttled
// per IP so a misbehaving gateway cannot flood the log.
Route::post('/mpesa/callback/{token?}', [MpesaCallbackController::class, 'handle'])
    ->middleware('throttle:60,1,mpesa')
    ->name('mpesa.callback');

// Public single-listing page (Sprint 63). Deliberately OUTSIDE the fan auth
// group: every public surface linked to `fan.packages.show`, so a visitor
// browsing a partner's hub was bounced to login the moment they clicked a
// package — before they had seen what was on offer. Signed-in fans still get
// the richer `fan.packages.show` (fixtures, seat map, itinerary map).
Route::middleware(PublicPageCopy::class)->group(function () {
    Route::get('/listings/{listing}', [ListingShowController::class, 'show'])
        ->name('listings.show');
});

// Public "Plan my trip" dialog (Sprint 64). An estimate without an account,
// then the estimate itself carries the visitor through sign-in to a booking
// or to the partner packages for that trip. See TripPlannerController.
Route::get('/plan-trip/data', [TripPlannerController::class, 'data'])
    ->middleware('throttle:60,1,plan-data')->name('plan-trip.data');
Route::post('/plan-trip/handoff', [TripPlannerController::class, 'handoff'])
    ->middleware('throttle:30,1,plan-handoff')->name('plan-trip.handoff');
Route::post('/listings/{listing}/book', [TripPlannerController::class, 'bookListing'])
    ->middleware('throttle:30,1,listing-book')->name('listings.book');
Route::get('/plan-trip/resume', [TripPlannerController::class, 'resume'])
    ->middleware('auth')->name('plan-trip.resume');

require __DIR__.'/auth.php';

// Institution (school / club / community group) group-trip surfaces —
// Sprint 62. Gated on the whole prefix so a route added later cannot forget
// the check, the way the partner Convert queue did for six sprints.
Route::middleware(['auth', 'verified', 'is_institution'])->prefix('institution')->name('institution.')->group(function () {
    Route::get('/dashboard', [App\Http\Controllers\Institution\DashboardController::class, 'index'])->name('dashboard');
    Route::get('/profile', [App\Http\Controllers\Institution\ProfileController::class, 'edit'])->name('profile');
    Route::put('/profile', [App\Http\Controllers\Institution\ProfileController::class, 'update'])->name('profile.update');
});

Route::middleware(['auth', 'verified'])->prefix('fan')->name('fan.')->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/budget-calculator', [BudgetController::class, 'index'])->name('budget-calculator');
    Route::get('/itineraries', [BudgetController::class, 'itineraries'])->name('itineraries');
    Route::post('/itineraries/{budget}/confirm', [BudgetController::class, 'confirm'])->name('budget.confirm');
    Route::get('/profile', [ProfileController::class, 'index'])->name('profile');
    Route::get('/profile/user/{user}', [ProfileController::class, 'show'])->name('profile.user');
    Route::get('/journey', [JourneyController::class, 'index'])->name('journey');
    Route::get('/bookings/{booking}', [JourneyController::class, 'show'])->name('bookings.show');
    // In-app checkout (Sprint 65) — Paystack, or demo settlement locally.
    Route::post('/bookings/{booking}/pay', [BookingPaymentController::class, 'pay'])->name('bookings.pay');
    Route::get('/bookings/{booking}/pay/callback', [BookingPaymentController::class, 'callback'])->name('bookings.pay.callback');
    Route::get('/wallet', [WalletController::class, 'index'])->name('wallet');

    // Loan Applications (Fan)
    Route::get('/loan-applications', [LoanApplicationController::class, 'index'])->name('loan-applications');
    Route::post('/loan-applications', [LoanApplicationController::class, 'store'])->name('loan-applications.store');
    Route::delete('/loan-applications/{loanApplication}', [LoanApplicationController::class, 'destroy'])->name('loan-applications.destroy');

    // Savings Goals (Fan)
    Route::get('/savings-goals', [SavingsGoalController::class, 'index'])->name('savings-goals');
    Route::post('/savings-goals', [SavingsGoalController::class, 'store'])->name('savings-goals.store');
    Route::put('/savings-goals/{savingsGoal}', [SavingsGoalController::class, 'update'])->name('savings-goals.update');
    Route::delete('/savings-goals/{savingsGoal}', [SavingsGoalController::class, 'destroy'])->name('savings-goals.destroy');

    // Saving for a trip with a bank partner (Sprint 67, prototype). TFE keeps
    // a link + consent; balances and history come live from the bank behind a
    // fresh password check (`savings.reauth`) and are never stored.
    Route::post('/savings-goals/{savingsGoal}/bank', [BankSavingsController::class, 'connect'])->name('bank-savings.connect');
    Route::get('/bank-savings/callback', [BankSavingsController::class, 'callback'])->name('bank-savings.callback');
    Route::delete('/bank-savings/{link}', [BankSavingsController::class, 'disconnect'])->name('bank-savings.disconnect');
    Route::middleware('savings.reauth')->group(function () {
        Route::get('/bank-savings/{link}', [BankSavingsController::class, 'show'])->name('bank-savings.show');
        Route::post('/bank-savings/{link}/deposit', [BankSavingsController::class, 'deposit'])->name('bank-savings.deposit');
        Route::post('/bookings/{booking}/pay-from-savings', [BankSavingsController::class, 'payBooking'])->name('bookings.pay-from-savings');
    });

    // Budget Delete
    Route::delete('/budgets/{budget}', [BudgetController::class, 'destroy'])->name('budgets.destroy');

    // School group declaration (Sprint 61) — a school official declares that
    // its own consent + safeguarding channels were followed, and how many
    // adults and minors travel. TFE holds no pupil data.
    Route::post('/budgets/{budget}/school-group', [SchoolGroupDeclarationController::class, 'store'])->name('budgets.school-group.store');
    Route::delete('/budgets/{budget}/school-group', [SchoolGroupDeclarationController::class, 'destroy'])->name('budgets.school-group.destroy');

    // API Routes for Fan Dashboard
    Route::post('/budget/save', [BudgetController::class, 'store'])->name('budget.save');
    Route::get('/budget/active', [BudgetController::class, 'getActive'])->name('budget.active');

    // Budget Calculator API
    Route::post('/api/budget/estimate', [BudgetApiController::class, 'estimate'])->name('api.budget.estimate');
    Route::post('/api/budget/cost-of-living', [BudgetApiController::class, 'costOfLiving'])->name('api.budget.col');
    Route::post('/api/budget/exchange-rate', [BudgetApiController::class, 'exchangeRate'])->name('api.budget.exchange');
    Route::post('/api/budget/visa-info', [BudgetApiController::class, 'visaInfo'])->name('api.budget.visa');

    // Feature Pages
    Route::get('/match-schedule', [MatchScheduleController::class, 'index'])->name('match-schedule');
    Route::get('/communication', [CommunicationController::class, 'index'])->name('communication');
    Route::get('/activities', [ActivityController::class, 'index'])->name('activities');
    Route::get('/events', [EventController::class, 'index'])->name('events');
    Route::get('/security', [SecurityController::class, 'index'])->name('security');
    Route::get('/contact', [ContactController::class, 'index'])->name('contact');
    Route::post('/contact', [ContactController::class, 'store'])
        ->middleware('throttle:5,1,fan-contact')->name('contact.store');

    // Ticketing (Sprint 46)
    Route::get('/tickets', [FanTicketController::class, 'index'])->name('tickets.index');
    Route::get('/tickets/purchases', [FanTicketController::class, 'purchases'])->name('tickets.purchases');
    Route::post('/tickets/{ticket}/buy', [FanTicketController::class, 'store'])->name('tickets.buy');
    Route::get('/tickets/{ticket}/blocks/{block}/seats', [FanTicketController::class, 'seats'])->name('tickets.blocks.seats');
    // A held order and paying for it (Nov 2026). The order page is also the
    // M-Pesa "check your phone" screen and the Paystack return address.
    Route::get('/tickets/orders/{purchase}', [FanTicketOrderController::class, 'show'])->name('tickets.orders.show');
    Route::post('/tickets/orders/{purchase}/pay', [FanTicketOrderController::class, 'pay'])->name('tickets.orders.pay');
    Route::get('/tickets/orders/{purchase}/callback', [FanTicketOrderController::class, 'callback'])->name('tickets.orders.callback');

    // Ecobank multicurrency virtual card (Sprint 46)
    Route::get('/virtual-card', [VirtualCardController::class, 'show'])->name('virtual-card');
    Route::post('/virtual-card/activate', [VirtualCardController::class, 'activate'])->name('virtual-card.activate');

    // Profile API
    Route::put('/profile/update', [ProfileController::class, 'update'])->name('profile.update');
    Route::post('/profile/avatar', [ProfileController::class, 'updateAvatar'])->name('profile.avatar.update');
    // Opt-in SMS / WhatsApp alerts (Sprint 66).
    Route::post('/text-alerts', [TextAlertsController::class, 'store'])->middleware('throttle:5,10,text-alerts')->name('text-alerts.store');
    Route::post('/text-alerts/verify', [TextAlertsController::class, 'verify'])->middleware('throttle:10,10,text-alerts-verify')->name('text-alerts.verify');
    Route::delete('/text-alerts', [TextAlertsController::class, 'destroy'])->name('text-alerts.destroy');

    // Social Feed
    Route::get('/feed', [FeedController::class, 'index'])->name('feed');
    Route::get('/feed/post/{post}', [FeedController::class, 'show'])->name('feed.post.show');
    Route::post('/feed', [FeedController::class, 'store'])->name('feed.store');
    Route::post('/feed/{post}/like', [FeedController::class, 'like'])->name('feed.like');
    Route::post('/feed/{post}/comment', [FeedController::class, 'comment'])->name('feed.comment');
    Route::post('/feed/{post}/repost', [FeedController::class, 'repost'])->name('feed.repost');
    Route::post('/feed/{post}/share', [FeedController::class, 'share'])->name('feed.share');
    Route::delete('/feed/{post}', [FeedController::class, 'destroy'])->name('feed.destroy');

    // Follow/Unfollow
    Route::post('/follow/{user}', [FollowController::class, 'toggle'])->name('follow.toggle');
    Route::get('/follow/{user}/preview', [FollowController::class, 'preview'])->name('follow.preview');

    // Stories
    Route::get('/stories', [StoriesController::class, 'index'])->name('stories');
    Route::post('/stories', [StoriesController::class, 'store'])->name('stories.store');
    Route::post('/stories/{story}/view', [StoriesController::class, 'view'])->name('stories.view');
    Route::post('/stories/{story}/reply', [StoriesController::class, 'reply'])->name('stories.reply');
    Route::post('/stories/{story}/link', [StoriesController::class, 'link'])->name('stories.link');
    Route::get('/stories/{story}/replies', [StoriesController::class, 'getReplies'])->name('stories.replies');
    Route::get('/stories/{story}/viewers', [StoriesController::class, 'viewers'])->name('stories.viewers');
    Route::delete('/stories/{story}', [StoriesController::class, 'destroy'])->name('stories.destroy');

    // Ad tracking
    Route::post('/ads/{ad}/impression', [AdController::class, 'trackImpression'])->name('ads.impression');
    Route::post('/ads/{ad}/click', [AdController::class, 'trackClick'])->name('ads.click');

    // Share
    Route::get('/share/options', [ShareController::class, 'getShareOptions'])->name('share.options');
    Route::post('/share', [ShareController::class, 'share'])->name('share');

    // Tribes — the whole feature lives in this one block so the shape of the
    // surface is readable at a glance (the discussion routes used to sit 40
    // lines further down under "Communication").
    Route::get('/tribes', [TribeController::class, 'index'])->name('tribes');
    Route::post('/tribes', [TribeController::class, 'store'])->name('tribes.store');
    Route::get('/tribes/{tribe}', [TribeController::class, 'show'])->name('tribes.show');
    Route::put('/tribes/{tribe}', [TribeController::class, 'update'])->name('tribes.update');
    Route::delete('/tribes/{tribe}', [TribeController::class, 'destroy'])->name('tribes.destroy');

    // Membership
    Route::post('/tribes/{tribe}/join', [TribeController::class, 'join'])->name('tribes.join');
    Route::post('/tribes/{tribe}/leave', [TribeController::class, 'leave'])->name('tribes.leave');
    Route::post('/tribes/{tribe}/requests/{joinRequest}/approve', [TribeController::class, 'approveRequest'])->name('tribes.requests.approve');
    Route::post('/tribes/{tribe}/requests/{joinRequest}/reject', [TribeController::class, 'rejectRequest'])->name('tribes.requests.reject');
    Route::post('/tribes/{tribe}/members/{user}/toggle-role', [TribeController::class, 'toggleRole'])->name('tribes.members.toggle-role');
    Route::delete('/tribes/{tribe}/members/{user}', [TribeController::class, 'removeMember'])->name('tribes.members.remove');

    // Discussions
    Route::post('/tribes/{tribe}/posts', [TribeController::class, 'createPost'])->name('tribes.posts.store');
    Route::get('/tribes/{tribe}/posts/{post}', [TribeController::class, 'showPost'])->name('tribes.posts.show');
    Route::delete('/tribes/{tribe}/posts/{post}', [TribeController::class, 'destroyPost'])->name('tribes.posts.destroy');
    Route::post('/tribes/{tribe}/posts/{post}/pin', [TribeController::class, 'togglePin'])->name('tribes.posts.pin');
    Route::post('/tribes/{tribe}/posts/{post}/reply', [TribeController::class, 'replyToPost'])->name('tribes.posts.reply');
    Route::delete('/tribes/{tribe}/replies/{reply}', [TribeController::class, 'destroyReply'])->name('tribes.replies.destroy');

    // Fan Store
    Route::get('/store', [FanStoreController::class, 'index'])->name('store');

    // Package detail (public detail of a single admin-managed package)
    Route::get('/packages/{package}', [PackageController::class, 'show'])
        ->name('packages.show');

    // Predict & Win
    Route::get('/predict-win', [PredictWinController::class, 'index'])->name('predict-win');
    Route::post('/predict-win/predict', [PredictWinController::class, 'predict'])->name('predict-win.predict');

    // Payment Routes (Enhanced)

    // Security Routes (Enhanced)
    Route::post('/security/password', [SecurityController::class, 'changePassword'])->name('security.password');
    Route::post('/security/two-factor', [SecurityController::class, 'toggleTwoFactor'])->name('security.two-factor');
    Route::post('/security/notifications', [SecurityController::class, 'toggleLoginNotifications'])->name('security.notifications');

    // Event RSVP Routes
    Route::post('/events/{event}/rsvp', [EventController::class, 'rsvp'])->name('events.rsvp');
    Route::delete('/events/{event}/rsvp', [EventController::class, 'cancelRsvp'])->name('events.rsvp.cancel');

    // Match Schedule Routes (Enhanced)
    Route::post('/match-schedule/{fixture}/favorite', [MatchScheduleController::class, 'toggleFavorite'])->name('match-schedule.favorite');

    // 2FA Routes
    Route::post('/security/two-factor/confirm', [SecurityController::class, 'confirmTwoFactor'])->name('security.two-factor.confirm');
    Route::post('/security/two-factor/recovery-codes', [SecurityController::class, 'newRecoveryCodes'])->name('security.two-factor.recovery-codes');

    // Communication Routes (Enhanced)
    Route::post('/communication/{message}/read', [CommunicationController::class, 'markAsRead'])->name('communication.read');
    Route::delete('/communication/{message}', [CommunicationController::class, 'deleteMessage'])->name('communication.delete');

    // Notifications & Messages
    Route::post('/notifications/read-all', [NotificationController::class, 'markNotificationsRead'])->name('notifications.read-all');
    Route::post('/messages/read-all', [NotificationController::class, 'markMessagesRead'])->name('messages.read-all');
});

// The dashboards' header search: a fan's, a school's or a partner's records.
Route::middleware(['auth', 'verified', 'throttle:60,1,record-search'])
    ->get('/search/records', RecordSearchController::class)->name('search.records');

// SerpAPI (Google Flights + Hotels) — auth only, no fan prefix
Route::middleware(['auth', 'verified'])->group(function () {
    Route::post('/api/search/flights', [SerpApiController::class, 'searchFlights'])->name('api.search.flights');
    Route::post('/api/search/hotels', [SerpApiController::class, 'searchHotels'])->name('api.search.hotels');
});

// Admin Routes
// An invited admin sets their password here (the link they were sent).
Route::middleware('guest')->group(function () {
    Route::get('/admin-invite', [TeamController::class, 'invitation'])->name('admin-invite');
    Route::post('/admin-invite', [TeamController::class, 'accept'])
        ->middleware('throttle:10,1,admin-invite')->name('admin-invite.accept');
});

Route::middleware(['auth', 'verified', 'is_admin', 'admin_team'])->prefix('admin')->name('admin.')->group(function () {
    // Working together (the OKJT kit's API; lib/adminTeam.js calls it).
    Route::post('/collaboration/heartbeat', [TeamController::class, 'heartbeat'])
        ->middleware('throttle:60,1,admin-heartbeat')->name('team.heartbeat');
    Route::get('/collaborators', [TeamController::class, 'collaborators'])->name('team.index');
    Route::middleware('admin_team:owner')->group(function () {
        Route::post('/collaborators/invite', [TeamController::class, 'invite'])
            ->middleware('throttle:20,1,admin-invites')->name('team.invite');
        Route::patch('/collaborators/{user}/role', [TeamController::class, 'updateRole'])->name('team.role');
        Route::delete('/collaborators/{user}', [TeamController::class, 'remove'])->name('team.remove');
    });
    Route::get('/comments', [CommentController::class, 'index'])->name('comments.index');
    Route::get('/comments/counts', [CommentController::class, 'counts'])->name('comments.counts');
    Route::post('/comments', [CommentController::class, 'store'])
        ->middleware('throttle:30,1,admin-comments')->name('comments.store');
    Route::patch('/comments/{comment}', [CommentController::class, 'update'])->name('comments.update');
    Route::delete('/comments/{comment}', [CommentController::class, 'destroy'])->name('comments.destroy');
    Route::get('/revisions', [HistoryController::class, 'index'])->name('history.index');
    Route::post('/revisions/{revision}/restore', [HistoryController::class, 'restore'])->name('history.restore');

    Route::get('/dashboard', [App\Http\Controllers\Admin\DashboardController::class, 'index'])->name('dashboard');

    // The header search's records (the kit's DashboardSearch).
    Route::get('/search', SearchController::class)->middleware('throttle:60,1,admin-search')->name('search');

    // Users Management
    Route::get('/users', [UserController::class, 'index'])->name('users');
    Route::put('/users/{user}', [UserController::class, 'update'])->name('users.update');
    Route::post('/users/{user}/toggle-admin', [UserController::class, 'toggleAdmin'])->middleware('admin_team:owner')->name('users.toggle-admin');
    Route::delete('/users/{user}', [UserController::class, 'destroy'])->name('users.destroy');

    // Profile Management
    Route::get('/profile', [App\Http\Controllers\Admin\ProfileController::class, 'index'])->name('profile');
    Route::put('/profile', [App\Http\Controllers\Admin\ProfileController::class, 'update'])->name('profile.update');

    // Security — the shared account-security surface (Sprint 53). Same
    // SecurityService as the fan + partner dashboards; only the rendered
    // Inertia page differs.
    Route::get('/security', [App\Http\Controllers\Admin\SecurityController::class, 'index'])->name('security');
    Route::post('/security/password', [App\Http\Controllers\Admin\SecurityController::class, 'changePassword'])->name('security.password');
    Route::post('/security/two-factor', [App\Http\Controllers\Admin\SecurityController::class, 'toggleTwoFactor'])->name('security.two-factor');
    Route::post('/security/two-factor/confirm', [App\Http\Controllers\Admin\SecurityController::class, 'confirmTwoFactor'])->name('security.two-factor.confirm');
    Route::post('/security/two-factor/recovery-codes', [App\Http\Controllers\Admin\SecurityController::class, 'newRecoveryCodes'])->name('security.two-factor.recovery-codes');
    Route::post('/security/notifications', [App\Http\Controllers\Admin\SecurityController::class, 'toggleLoginNotifications'])->name('security.notifications');

    // Events Management
    Route::get('/events', [App\Http\Controllers\Admin\EventController::class, 'index'])->name('events');
    Route::post('/events', [App\Http\Controllers\Admin\EventController::class, 'store'])->name('events.store');
    Route::put('/events/{event}', [App\Http\Controllers\Admin\EventController::class, 'update'])->name('events.update');
    Route::delete('/events/{event}', [App\Http\Controllers\Admin\EventController::class, 'destroy'])->name('events.destroy');

    // Content Management
    Route::get('/content', [ContentController::class, 'index'])->name('content');
    Route::get('/posts', [ContentController::class, 'posts'])->name('posts.index');
    Route::post('/content/settings', [ContentController::class, 'updateSettings'])->name('content.settings.update');
    Route::delete('/content/posts/{post}', [ContentController::class, 'deletePost'])->name('content.posts.delete');
    Route::post('/content/stadium-images/reset', [ContentController::class, 'resetStadiumImage'])->name('content.stadium-images.reset');

    // News Management
    Route::get('/news', [App\Http\Controllers\Admin\NewsController::class, 'index'])->name('news.index');
    Route::post('/news', [App\Http\Controllers\Admin\NewsController::class, 'store'])->name('news.store');
    Route::put('/news/{news}', [App\Http\Controllers\Admin\NewsController::class, 'update'])->name('news.update');
    Route::delete('/news/{news}', [App\Http\Controllers\Admin\NewsController::class, 'destroy'])->name('news.destroy');

    // Ads Management
    Route::get('/ads', [App\Http\Controllers\Admin\AdController::class, 'index'])->name('ads.index');
    Route::post('/ads', [App\Http\Controllers\Admin\AdController::class, 'store'])->name('ads.store');
    Route::put('/ads/{ad}', [App\Http\Controllers\Admin\AdController::class, 'update'])->name('ads.update');
    Route::delete('/ads/{ad}', [App\Http\Controllers\Admin\AdController::class, 'destroy'])->name('ads.destroy');

    // Settings
    Route::get('/settings', [SettingsController::class, 'index'])->name('settings');
    Route::post('/settings', [SettingsController::class, 'update'])->name('settings.update');
    Route::post('/settings/tournaments/refresh', [SettingsController::class, 'refreshTournaments'])->name('settings.tournaments.refresh');
    // Announcements
    Route::get('/announcements', [AnnouncementsController::class, 'index'])->name('announcements');
    Route::post('/announcements', [AnnouncementsController::class, 'store'])->name('announcements.store');
    Route::put('/announcements/{announcement}', [AnnouncementsController::class, 'update'])->name('announcements.update');
    Route::put('/announcements/{announcement}/toggle', [AnnouncementsController::class, 'toggle'])->name('announcements.toggle');
    Route::delete('/announcements/{announcement}', [AnnouncementsController::class, 'destroy'])->name('announcements.destroy');

    // Messages
    Route::get('/messages', [MessagesController::class, 'index'])->name('messages');
    Route::put('/messages/{message}/read', [MessagesController::class, 'markAsRead'])->name('messages.read');
    Route::delete('/messages/{message}', [MessagesController::class, 'destroy'])->name('messages.destroy');
    Route::put('/internal-messages/{internalMessage}/read', [MessagesController::class, 'markInternalAsRead'])->name('messages.internal.read');
    Route::delete('/internal-messages/{internalMessage}', [MessagesController::class, 'destroyInternal'])->name('messages.internal.destroy');

    // Analytics
    Route::get('/analytics', [App\Http\Controllers\Admin\AnalyticsController::class, 'index'])->name('analytics');

    // Whether TFE is well: database, email, scheduler, last night's backup.
    Route::get('/health', fn () => Inertia::render('Admin/Health', ['report' => Health::run()]))->name('health');

    // Media library — the shared gallery of uploaded photos/videos. Every
    // image field can pick from here instead of re-uploading.
    Route::get('/media', [MediaController::class, 'index'])->name('media.index');
    Route::get('/media/list', [MediaController::class, 'list'])->name('media.list');
    Route::post('/media', [MediaController::class, 'store'])->name('media.store');
    Route::delete('/media/{media}', [MediaController::class, 'destroy'])->name('media.destroy');

    // Partner directory (Sprint 9) — verify, feature, edit branded hub.
    Route::get('/partners', [PartnerController::class, 'index'])->name('partners.index');
    Route::get('/partners/{user}', [PartnerController::class, 'edit'])->name('partners.edit');
    Route::put('/partners/{user}', [PartnerController::class, 'update'])->name('partners.update');

    // Sprint 47 Phase C — listing safety surface (takedowns + re-publish).
    Route::get('/listing-approvals', [ListingApprovalController::class, 'index'])->name('listing-approvals.index');
    Route::post('/listing-approvals/bulk/reject', [ListingApprovalController::class, 'bulkReject'])->name('listing-approvals.bulk-reject');
    Route::post('/listing-approvals/{listing}/approve', [ListingApprovalController::class, 'approve'])->name('listing-approvals.approve');
    Route::post('/listing-approvals/{listing}/reject', [ListingApprovalController::class, 'reject'])->name('listing-approvals.reject');

    // Tribes Management
    Route::get('/tribes', [App\Http\Controllers\Admin\TribeController::class, 'index'])->name('tribes.index');
    Route::get('/tribes/{tribe}', [App\Http\Controllers\Admin\TribeController::class, 'show'])->name('tribes.show');
    Route::put('/tribes/{tribe}', [App\Http\Controllers\Admin\TribeController::class, 'update'])->name('tribes.update');
    Route::delete('/tribes/{tribe}', [App\Http\Controllers\Admin\TribeController::class, 'destroy'])->name('tribes.destroy');

    // Tournament management (Sprint 49) — everything about a tournament in one
    // place: featured pick, Wikipedia refresh, branding, imagery and venues.
    Route::get('/tournaments', [TournamentController::class, 'index'])->name('tournaments.index');
    Route::post('/tournaments/feature', [TournamentController::class, 'feature'])->name('tournaments.feature');
    Route::post('/tournaments/refresh', [TournamentController::class, 'refresh'])->name('tournaments.refresh');
    Route::get('/tournaments/{tournament}', [TournamentController::class, 'edit'])->name('tournaments.edit');
    Route::post('/tournaments/{tournament}', [TournamentController::class, 'update'])->name('tournaments.update');

    // Stories Management
    Route::get('/stories', [StoryController::class, 'index'])->name('stories.index');
    Route::delete('/stories/{story}', [StoryController::class, 'destroy'])->name('stories.destroy');
});

// Partner Routes
Route::middleware(['auth', 'verified', 'is_partner'])->prefix('partner')->name('partner.')->group(function () {
    Route::get('/dashboard', [App\Http\Controllers\Partner\DashboardController::class, 'index'])->name('dashboard');
    Route::get('/requests', [App\Http\Controllers\Partner\DashboardController::class, 'requests'])->name('requests');
    Route::get('/requests/{budget}', [App\Http\Controllers\Partner\DashboardController::class, 'show'])->name('requests.show');
    Route::put('/requests/{budget}', [App\Http\Controllers\Partner\DashboardController::class, 'update'])->name('requests.update');

    // Profile Routes
    Route::get('/profile', [App\Http\Controllers\Partner\ProfileController::class, 'index'])->name('profile');
    Route::post('/profile', [App\Http\Controllers\Partner\ProfileController::class, 'update'])->name('profile.update');

    // Security Routes
    Route::get('/security', [App\Http\Controllers\Partner\SecurityController::class, 'index'])->name('security');
    Route::post('/security/password', [App\Http\Controllers\Partner\SecurityController::class, 'changePassword'])->name('security.password');
    Route::post('/security/two-factor', [App\Http\Controllers\Partner\SecurityController::class, 'toggleTwoFactor'])->name('security.two-factor');
    Route::post('/security/two-factor/confirm', [App\Http\Controllers\Partner\SecurityController::class, 'confirmTwoFactor'])->name('security.two-factor.confirm');
    Route::post('/security/two-factor/recovery-codes', [App\Http\Controllers\Partner\SecurityController::class, 'newRecoveryCodes'])->name('security.two-factor.recovery-codes');
    Route::post('/security/notifications', [App\Http\Controllers\Partner\SecurityController::class, 'toggleLoginNotifications'])->name('security.notifications');

    // Sprint 10 — Publish tab: partner-authored listings CRUD.
    Route::get('/listings', [ListingController::class, 'index'])->name('listings.index');
    Route::get('/listings/fixtures', [ListingController::class, 'fixtures'])->name('listings.fixtures');
    Route::post('/listings', [ListingController::class, 'store'])->name('listings.store');
    Route::put('/listings/{listing}', [ListingController::class, 'update'])->name('listings.update');
    Route::post('/listings/{listing}/toggle', [ListingController::class, 'toggle'])->name('listings.toggle');
    Route::delete('/listings/{listing}', [ListingController::class, 'destroy'])->name('listings.destroy');

    // Sprint 46 — ticketing partner inventory + sales queue.
    Route::get('/tickets', [PartnerTicketController::class, 'index'])->name('tickets.index');
    Route::get('/tickets/sales', [PartnerTicketController::class, 'sales'])->name('tickets.sales');

    // Seat prices per tier and stand, per fixture. Ownership in the controller.
    Route::get('/pricing', [PricingController::class, 'index'])->name('pricing.index');
    Route::put('/pricing/{ticket}', [PricingController::class, 'update'])->name('pricing.update');

    // Hospitality boxes, per fixture. Ownership is checked in the controller.
    Route::get('/hospitality', [HospitalityController::class, 'index'])->name('hospitality.index');
    Route::post('/hospitality/{ticket}/boxes', [HospitalityController::class, 'store'])->name('hospitality.store');
    Route::put('/hospitality/{ticket}/boxes/{box}', [HospitalityController::class, 'update'])->name('hospitality.update');
    Route::delete('/hospitality/{ticket}/boxes/{box}', [HospitalityController::class, 'destroy'])->name('hospitality.destroy');
    Route::post('/hospitality/{ticket}/boxes/{box}/booked', [HospitalityController::class, 'book'])->name('hospitality.book');
    Route::delete('/hospitality/{ticket}/boxes/{box}/booked', [HospitalityController::class, 'release'])->name('hospitality.release');
    Route::post('/hospitality/{ticket}/copy', [HospitalityController::class, 'copy'])->name('hospitality.copy');

    // Sprint 10 — Measure tab: per-partner analytics.
    Route::get('/analytics', [App\Http\Controllers\Partner\AnalyticsController::class, 'index'])->name('analytics');

    // Sprint 14 — finance-partner loan review. Only reachable by
    // finance_partner users; controller enforces ownership. Distinct
    // path prefix so it never collides with /requests/{budget}.
    Route::get('/loans/{loanApplication}', [LoanReviewController::class, 'show'])->name('loans.show');
    Route::put('/loans/{loanApplication}', [LoanReviewController::class, 'update'])->name('loans.update');

    // Communication/Messages Routes
    Route::get('/messages', [App\Http\Controllers\Partner\CommunicationController::class, 'index'])->name('messages');
    Route::post('/messages', [App\Http\Controllers\Partner\CommunicationController::class, 'store'])->name('messages.store');
    Route::post('/messages/{budget}/read', [App\Http\Controllers\Partner\CommunicationController::class, 'markAsRead'])->name('messages.read');
});

// The SIMULATED bank's own pages (Sprint 67) — stand-ins for a real bank's
// hosted onboarding and phone prompt. Signed URLs only, and off in production
// unless SAVINGS_SANDBOX is set for a demo.
if (config('savings.sandbox.enabled')) {
    Route::middleware(['auth', 'signed'])->prefix('sandbox-bank')->name('sandbox-bank.')->group(function () {
        Route::get('/onboard', [SandboxBankController::class, 'onboard'])->name('onboard');
        Route::post('/onboard', [SandboxBankController::class, 'open'])->name('open');
        Route::get('/approve', [SandboxBankController::class, 'approve'])->name('approve');
        Route::post('/approve', [SandboxBankController::class, 'confirm'])->name('confirm');
    });
}
