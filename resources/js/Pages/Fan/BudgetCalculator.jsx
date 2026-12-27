import React, { useState, useEffect, lazy, Suspense } from 'react';
import FanLayout from '@/Layouts/FanLayout';
import { getFlightOrigins, getRateForCurrency, SUPPORTED_CURRENCIES } from '@/Data/BudgetPricingData';
import { formatMoney, statusLabel } from '@/lib/utils';
import { estimateTrip } from '@/lib/tripEstimate';
import MatchCard from '@/Components/Fan/MatchCard';
import FlightSelector from '@/Components/Fan/FlightSelector';
import HotelSelector from '@/Components/Fan/HotelSelector';
import TravelPreferencesWizard from '@/Components/Fan/TravelPreferencesWizard';
import PackagePicker from '@/Components/Fan/PackagePicker';
import StepFlow from '@/Components/Common/StepFlow';
import TripPlannerDialog from '@/Components/Common/TripPlannerDialog';
import { openTripPlanner, findFixtureById } from '@/lib/tripPlanner';
import SchoolGroupWizard from '@/Components/Fan/SchoolGroupWizard';
import '../../../css/fan/travel-preferences-wizard.css';
import { router, usePage } from '@inertiajs/react';
import { toast } from 'sonner';
import axios from 'axios';
import DashboardPage from '@/Components/Common/DashboardPage';
import { DashboardSection } from '@/Components/Common/DashboardBlocks';
import { Figures } from '@/Components/Common/RecordsPage';
import TfeModal from '@/Components/Common/TfeModal';
import '../../../css/fan/budget-calculator.css';
import { useTournament } from '@/Context/TournamentContext';
import { countryFlagMap, TEAM_CODES } from '@/Data/countryFlags';
import { iataForOrigin, iataForDestination, destinationCityForHotel } from '@/Data/airports';
import { resolveStadiumImage } from '@/Data/stadiumImages';
import { SkeletonSlab } from '@/Components/Common/Skeleton';
import MatchFilterDialog from '@/Components/Fan/Calculator/MatchFilterDialog';
import CalculatorRecap from '@/Components/Fan/Calculator/CalculatorRecap';
import { saveErrorStep, saveErrorMessage } from '@/lib/calculatorErrors';

// Only needed once there is a result / once the fan asks to print, so they
// load on demand rather than with step 1 (Sprint 69).
const CalculatorResults = lazy(() => import('@/Components/Fan/Calculator/CalculatorResults'));
const ItineraryPrintView = lazy(() => import('@/Components/Fan/Calculator/ItineraryPrintView'));

export default function BudgetCalculator({
    // Null for an individual account, so the declaration prompt below can
    // never fire for one (Sprint 62).
    institution = null,
    savedBudgets: initialBudgets = [],
    financePartners = [],
    budgetToEdit = null,
    tournamentPricing: rawPricing = {},
    tournamentId: initialTournamentId = '',
    packages = [],
    // Fixture bundle is deferred by the server — on first paint it's
    // undefined; Inertia fills it in via a background partial reload.
    fixtureBundle = null,
    // Bowl payloads for every catalogued venue, also deferred. Empty until
    // the partial reload lands, which is why the seat map section guards on
    // length rather than assuming it is there.
    venueBowls = [],
    // The public "Plan my trip" estimate, carried through sign-in (Sprint 64).
    plannerEstimate = null,
}) {
    // Shared, name-keyed stadium imagery (see HandleInertiaRequests).
    const { stadiumImages, flash } = usePage().props;

    // A plan reaches a partner's Convert queue the moment it is saved
    // against their listing, so an institution that declares its group
    // afterwards leaves a window in which the partner reads the brief with
    // no minors flag on it. The server flashes the id of a just-saved plan
    // that has no declaration, and the wizard opens on it (Sprint 62).
    const [declareFor, setDeclareFor] = useState(null);
    const pendingDeclaration = flash?.declare_group ?? null;

    useEffect(() => {
        if (!pendingDeclaration || !institution) return;
        setDeclareFor({ id: pendingDeclaration, reference_id: null, school_group: null });
    }, [pendingDeclaration, institution]);
    // Package the fan picked at step 0. null = they're building custom.
    const [selectedPackage, setSelectedPackage] = useState(null);
    // Unpack the deferred bundle with sane defaults so the component
    // renders (in a loading state) before the fetch lands.
    const allFixtures = fixtureBundle?.allFixtures || [];
    const userFavorites = fixtureBundle?.userFavorites || [];
    const venues = fixtureBundle?.venues || [];
    const stages = fixtureBundle?.stages || [];
    const groups = fixtureBundle?.groups || [];
    const teams = fixtureBundle?.teams || [];
    const venueCountries = fixtureBundle?.venueCountries || {};
    const fixturesLoading = !fixtureBundle;
    const { tournament } = useTournament();
    const tournamentPricing = rawPricing;
    // Sprint 28 — fan-selected display currency. USD is the platform
    // baseline and the currency the calculator engine computes in;
    // `estimatedCost` and every `breakdown` value are stored in
    // whatever `currency` says. Change the picker → recompute.
    const [currency, setCurrency] = useState(budgetToEdit?.currency || 'USD');
    const rate = getRateForCurrency(tournamentPricing, currency);
    // Wizard State — start at step 0 (package picker) so fans see the
    // fast-path prepacked options before building custom. budgetToEdit
    // and the ?match= deep link skip past it (handled below).
    const [wizardStep, setWizardStep] = useState(0);
    // A first plan starts from Quick plan; this opens the full wizard instead.
    const [stepByStep, setStepByStep] = useState(false);
    const [arrivedWithMatch] = useState(() => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('match'));
    
    // Filter State
    const [selectedStadiums, setSelectedStadiums] = useState([]);
    const [selectedStages, setSelectedStages] = useState([]);
    const [selectedTeams, setSelectedTeams] = useState([]);
    const [selectedCountries, setSelectedCountries] = useState([]);
    const [showFilterModal, setShowFilterModal] = useState(false);
    const [filterTab, setFilterTab] = useState('stadium');
    
    // Match Selection
    const [filteredMatches, setFilteredMatches] = useState([]);
    const [selectedMatchIds, setSelectedMatchIds] = useState([]);
    
    // Travel Preferences
    const [flightClass, setFlightClass] = useState('economy');
    const [flightOrigin, setFlightOrigin] = useState(() => {
        const origins = getFlightOrigins(tournamentPricing);
        return origins[0]?.id || 'north_america';
    });
    const [accommodation, setAccommodation] = useState('3_star');
    const [nights, setNights] = useState(7);
    const [spendingTier, setSpendingTier] = useState('mid_range');
    const [travelGroupSize, setTravelGroupSize] = useState(1);
    const [includeInsurance, setIncludeInsurance] = useState(true);
    const [includeVisa, setIncludeVisa] = useState(true);
    const [merchandisePerMatch, setMerchandisePerMatch] = useState(true);
    
    // Results
    const [estimatedCost, setEstimatedCost] = useState(0);
    const [breakdown, setBreakdown] = useState({});
    const [showResults, setShowResults] = useState(false);
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(false);

    // Wizard progress — the labelled run for the StepFlow bar, plus the
    // 1-based cursor into it. Step 0 (the package picker) only exists when
    // this tournament has packages, so both the list and the cursor shift
    // by one with it; `showResults` is the last position, since the summary
    // is somewhere the fan arrives rather than a state outside the flow.
    const hasPackageStep = Boolean(packages && packages.length > 0);
    const wizardStepLabels = [
        hasPackageStep ? { title: 'Start', icon: 'fas fa-layer-group' } : null,
        { title: 'Approach', icon: 'fas fa-futbol' },
        { title: 'Matches', icon: 'fas fa-calendar-check' },
        { title: 'Travel', icon: 'fas fa-suitcase-rolling' },
        { title: 'Flights + stay', icon: 'fas fa-plane' },
        { title: 'Summary', icon: 'fas fa-receipt' },
    ].filter(Boolean);
    // Clamped because a tournament with no packages starts at wizardStep 0
    // for the one frame before the skip effect moves it to 1 — position 0
    // is not a step in that list, and reading as "not started" would be a
    // visible flicker on every load.
    const wizardCursor = showResults
        ? wizardStepLabels.length
        : Math.min(
            Math.max(wizardStep + (hasPackageStep ? 1 : 0), 1),
            wizardStepLabels.length,
        );
    
    // Quick Estimate Mode (for tournaments without fixtures)
    const [quickEstimate, setQuickEstimate] = useState(false);
    const [quickEstimateMatches, setQuickEstimateMatches] = useState(3);
    const [quickEstimateKnockoutPct, setQuickEstimateKnockoutPct] = useState(30);
    
    // Saved Budgets
    const [savedBudgets, setSavedBudgets] = useState(initialBudgets);
    const [showSavedBudgets, setShowSavedBudgets] = useState(false);

    // Custom UI States
    const [showNamingModal, setShowNamingModal] = useState(false);
    const [itineraryName, setItineraryName] = useState('');
    const [showItinerary, setShowItinerary] = useState(false);

    // Real flight/hotel selections from SerpAPI
    const [selectedFlight, setSelectedFlight] = useState(null);
    const [selectedHotel, setSelectedHotel] = useState(null);
    const [realFlightPrice, setRealFlightPrice] = useState(null);
    const [realHotelPrice, setRealHotelPrice] = useState(null);

    // Initialize from budgetToEdit
    useEffect(() => {
        if (budgetToEdit) {
            setSelectedMatchIds(budgetToEdit.match_ids || []);
            setFlightClass(budgetToEdit.flight_class || 'economy');
            setAccommodation(budgetToEdit.accommodation_level || '3_star');
            setNights(budgetToEdit.nights || 7);
            
            // Populate filteredMatches with the selected matches so step 2 isn't empty
            const selectedMatches = allFixtures.filter(m => 
                (budgetToEdit.match_ids || []).includes(m.id)
            );
            setFilteredMatches(selectedMatches);

            // If already calculated or has breakdown, we can skip to results
            if (budgetToEdit.breakdown) {
                setBreakdown(budgetToEdit.breakdown);
                setEstimatedCost(budgetToEdit.total_cost);
                setShowResults(true);
                setWizardStep(3); 
            } else {
                setWizardStep(2); 
            }
        }
    }, [budgetToEdit]);

    // Carry the public planner's choices in, so nothing the visitor already
    // answered is asked again. The wizard stays on the package step — that is
    // what "Explore packages" promised — with the estimate beside it.
    useEffect(() => {
        if (!plannerEstimate || budgetToEdit) return;
        if (plannerEstimate.currency) setCurrency(plannerEstimate.currency);
        if (plannerEstimate.nights) setNights(plannerEstimate.nights);
        if (plannerEstimate.flight_class) setFlightClass(plannerEstimate.flight_class);
        if (plannerEstimate.flight_origin) setFlightOrigin(plannerEstimate.flight_origin);
        if (plannerEstimate.accommodation_level) setAccommodation(plannerEstimate.accommodation_level);
        if (plannerEstimate.group_size) setTravelGroupSize(plannerEstimate.group_size);
        const ids = plannerEstimate.match_ids || [];
        if (ids.length) {
            setSelectedMatchIds(ids);
        } else if (plannerEstimate.match_count) {
            setQuickEstimate(true);
            setQuickEstimateMatches(plannerEstimate.match_count);
        }
    }, [plannerEstimate]);

    // Fixtures arrive deferred; fill step 2's list once they land.
    useEffect(() => {
        const ids = plannerEstimate?.match_ids || [];
        if (!ids.length || !allFixtures.length) return;
        setFilteredMatches(allFixtures.filter((m) => ids.includes(m.id)));
    }, [plannerEstimate, allFixtures.length]);

    const applyPlannerEstimate = () => {
        setBreakdown(plannerEstimate.breakdown || {});
        setEstimatedCost(Number(plannerEstimate.total_cost) || 0);
        setShowResults(true);
    };

    // Package picker handlers — step-0 chooser wires into these.
    const handlePickPackage = (pkg) => {
        if (!pkg) return;
        setSelectedPackage(pkg);
        // Pre-fill wizard state from the package template. Fan can still
        // tweak in later steps; we track the origin via selectedPackage
        // so the save call carries package_id.
        setSelectedMatchIds(pkg.included_match_ids || []);
        setFlightClass(pkg.flight_class || 'economy');
        setAccommodation(pkg.accommodation_level || '3_star');
        setNights(pkg.nights || 7);
        // Populate filteredMatches so step 2 shows the package's matches.
        if (Array.isArray(pkg.included_match_ids) && pkg.included_match_ids.length > 0 && allFixtures.length > 0) {
            const matches = allFixtures.filter((m) => pkg.included_match_ids.includes(m.id));
            setFilteredMatches(matches);
        }
        setWizardStep(2);
    };

    const handleBuildCustom = () => {
        setSelectedPackage(null);
        setWizardStep(1);
    };

    // Skip step 0 automatically if the fan is editing an existing budget,
    // landed via a ?match=… deep link, or clicked "Use this package" on a
    // detail page (?package=<id>). Also skip if no packages exist for
    // this tournament — no point showing an empty picker.
    useEffect(() => {
        if (budgetToEdit) return; // handled in its own effect
        const params = new URLSearchParams(window.location.search);
        if (params.get('match')) return;

        // Deep-link from the package detail page.
        const pkgIdParam = params.get('package');
        if (pkgIdParam) {
            const pkg = (packages || []).find(p => String(p.id) === String(pkgIdParam));
            if (pkg) {
                handlePickPackage(pkg);
                return;
            }
        }

        if (!packages || packages.length === 0) {
            setWizardStep(1);
        }
    }, [budgetToEdit, packages]);

    // Initialize from URL query parameter (e.g., ?match=19 from Plan Trip CTA)
    useEffect(() => {
        if (budgetToEdit) return; // Don't override budgetToEdit
        const params = new URLSearchParams(window.location.search);
        const matchIdParam = params.get('match');
        if (matchIdParam) {
            // Ids are strings ("db_105"); parseInt made them NaN, so this deep
            // link never found its match. Fixtures also arrive deferred, so
            // wait for them rather than running once against an empty list.
            const match = findFixtureById(allFixtures, matchIdParam);
            if (match) {
                setFilteredMatches([match]);
                setSelectedMatchIds([match.id]);
                setWizardStep(2);
            }
        }
    }, [allFixtures.length]);

    // Sync savedBudgets state when props change
    useEffect(() => {
        setSavedBudgets(initialBudgets);
    }, [initialBudgets]);



    // Get unique values from props (passed from controller)
    const allVenues = venues;
    const allStages = stages;
    const allGroups = groups;

    // Stadium image lookup for a venue name. The tournament's venue rows come
    // first (StadiumImageService has already overlaid the locally-hosted WebP
    // onto them server-side), then the shared name-keyed map catches venues
    // that appear on a fixture but not in the venue list — fixture venue
    // strings and Wikipedia venue titles don't always agree. A miss falls
    // through to the component's existing placeholder, unchanged.
    const venueImages = React.useMemo(function () {
        var map = {};
        var venuesList = (tournament && tournament.venues) || [];
        venuesList.forEach(function (v) {
            if (v && v.name) {
                map[v.name] = v.image || v.thumbnail || null;
            }
        });
        return map;
    }, [tournament]);

    const venueImageFor = React.useCallback(function (venueName) {
        if (!venueName) return null;

        return venueImages[venueName] || resolveStadiumImage(venueName, stadiumImages);
    }, [venueImages, stadiumImages]);

    // Seat-map venues, the fan's own first.
    //
    // A fixture's venue string and a catalogue venue's canonical name do not
    // reliably match ("Kasarani Stadium" vs "Moi International Sports Centre,
    // Kasarani"), so they are joined on the resolved IMAGE url instead — the
    // shared `stadiumImages` map already indexes every alias to the same url a
    // bowl payload carries, so this reuses the alias table rather than growing
    // a second client-side copy of it. No match just leaves config order.
    const orderedVenueBowls = React.useMemo(function () {
        var bowls = venueBowls || [];
        if (!bowls.length) return [];

        var selected = allFixtures.filter(function (m) { return selectedMatchIds.includes(m.id); });
        if (!selected.length) return bowls;

        var wanted = [];
        selected.forEach(function (m) {
            var url = venueImageFor(m.venue);
            if (url && wanted.indexOf(url) === -1) wanted.push(url);
        });

        var mine = [];
        var rest = bowls.slice();

        wanted.forEach(function (url) {
            var i = rest.findIndex(function (b) { return b.image === url; });
            if (i !== -1) mine.push(rest.splice(i, 1)[0]);
        });

        return mine.concat(rest);
    }, [venueBowls, allFixtures, selectedMatchIds, venueImageFor]);

    const selectedMatches = React.useMemo(
        () => allFixtures.filter((m) => selectedMatchIds.includes(m.id)),
        [allFixtures, selectedMatchIds],
    );

    // Favorite matches based on fixture_id
    const favoriteMatches = allFixtures.filter(match => {
        if (!Array.isArray(userFavorites) || userFavorites.length === 0) {
            return false;
        }
        return userFavorites.some(fav => fav.fixture_id === match.id);
    });

    const startWithFavorites = () => {
        if (!favoriteMatches.length) {
            toast.error('You have no favorite matches yet. Go to Match Schedule to add some.');
            return;
        }
        const favIds = favoriteMatches.map(m => m.id);
        setFilteredMatches(favoriteMatches);
        setSelectedMatchIds(favIds);
        setWizardStep(2);
    };

    // Open filter modal
    const openFilterModal = () => {
        setShowFilterModal(true);
    };

    // Close filter modal
    const closeFilterModal = () => {
        setShowFilterModal(false);
    };

    // Toggle stadium selection
    const toggleStadium = (stadium) => {
        setSelectedStadiums(prev => 
            prev.includes(stadium) ? prev.filter(s => s !== stadium) : [...prev, stadium]
        );
    };

    // Toggle stage selection
    const toggleStage = (stage) => {
        setSelectedStages(prev => 
            prev.includes(stage) ? prev.filter(s => s !== stage) : [...prev, stage]
        );
    };

    // Toggle team selection
    const toggleTeam = (team) => {
        setSelectedTeams(prev => 
            prev.includes(team) ? prev.filter(t => t !== team) : [...prev, team]
        );
    };

    // Apply filters and show matches
    const applyFilters = () => {
        let matches = allFixtures;
        
        if (selectedCountries.length > 0) {
            matches = matches.filter(m => {
                const venueCountry = venueCountries[m.venue];
                return venueCountry && selectedCountries.includes(venueCountry);
            });
        }
        if (selectedStadiums.length > 0) {
            matches = matches.filter(m => selectedStadiums.includes(m.venue));
        }
        if (selectedStages.length > 0) {
            matches = matches.filter(m => selectedStages.includes(m.stage));
        }
        if (selectedTeams.length > 0) {
            matches = matches.filter(m => 
                selectedTeams.includes(m.homeTeam) || selectedTeams.includes(m.awayTeam)
            );
        }
        
        setFilteredMatches(matches);
        closeFilterModal();
        setWizardStep(2);
    };

    // Toggle country selection
    const toggleCountry = (country) => {
        setSelectedCountries(prev => 
            prev.includes(country) ? prev.filter(c => c !== country) : [...prev, country]
        );
    };

    // Check for match time/location conflicts
    const getMatchConflict = (matchId) => {
        const currentMatch = allFixtures.find(m => m.id === matchId);
        if (!currentMatch) return null;

        const otherSelected = allFixtures.filter(m => 
            selectedMatchIds.includes(m.id) && m.id !== matchId
        );

        const conflict = otherSelected.find(m => 
            m.date === currentMatch.date && 
            m.time === currentMatch.time && 
            m.venue !== currentMatch.venue
        );

        return conflict;
    };

    // Toggle Match Selection
    const toggleMatch = (matchId) => {
        setSelectedMatchIds(prev => 
            prev.includes(matchId) 
                ? prev.filter(id => id !== matchId)
                : [...prev, matchId]
        );
    };

    // Calculate Budget — tries API first, falls back to client-side
    const calculateBudget = () => {
        const hasMatches = quickEstimate || selectedMatchIds.length > 0;
        if (!hasMatches) {
            toast.warning("Please select at least one match or use Quick Estimate.");
            return;
        }
        setLoading(true);

        const FLIGHT_ORIGINS = getFlightOrigins(tournamentPricing);
        const originData = FLIGHT_ORIGINS.find(o => o.id === flightOrigin) || FLIGHT_ORIGINS[0];
        const originCode = iataForOrigin(originData);

        const firstSelectedVenue = quickEstimate ? null : (
            allFixtures.find(m => selectedMatchIds.includes(m.id))?.venue || null
        );
        const destCity = destinationCityForHotel(tournament, firstSelectedVenue);

        const now = new Date();
        const departDate = new Date(now);
        departDate.setMonth(departDate.getMonth() + 3);
        const returnDate = new Date(departDate);
        returnDate.setDate(returnDate.getDate() + nights);

        const apiParams = {
            tournament_id: initialTournamentId || tournament?.id || 'afcon_2027',
            origin_code: originCode,
            destination_city: destCity,
            departure_date: departDate.toISOString().split('T')[0],
            return_date: returnDate.toISOString().split('T')[0],
            nights,
            flight_class: flightClass,
            spending_tier: spendingTier,
            group_size: travelGroupSize,
            match_count: quickEstimate ? quickEstimateMatches : selectedMatchIds.length,
            knockout_pct: quickEstimate ? quickEstimateKnockoutPct : 30,
            passport_country: 'KEN',
            include_insurance: includeInsurance,
            include_visa: includeVisa,
            include_merchandise: merchandisePerMatch,
        };

        // Real URL is /fan/api/budget/estimate — the route sits inside the fan
        // group in routes/web.php. Named-route lookup so a group rename doesn't
        // resurrect the old 404. (Sprint 44 follow-up.)
        axios.post(route('fan.api.budget.estimate'), apiParams, { timeout: 10000 })
            .then(res => {
                if (res.data?.success && res.data.data) {
                    const d = res.data.data;
                    // The server still speaks KES. Round-trip through USD so
                    // the fan's currency pick controls the display —
                    // usd = kes_value / server_kes_rate; display = usd * our_rate.
                    const serverKesRate = d.summary.exchange_rate || 1;
                    const targetRate = getRateForCurrency(tournamentPricing, currency);
                    const convert = (kes) => (kes / serverKesRate) * targetRate;
                    const displayBreakdown = {};
                    Object.entries(d.breakdown).forEach(([key, val]) => {
                        displayBreakdown[key] = convert(val.kes);
                    });
                    const displayTotal = convert(d.summary.total_kes);
                    setBreakdown(displayBreakdown);
                    setEstimatedCost(displayTotal);
                    setLoading(false);
                    setShowResults(true);
                    trackUsage(apiParams.match_count, displayTotal);
                } else {
                    throw new Error('API returned failure');
                }
            })
            .catch(() => {
                // Fallback to client-side calculation
                clientSideCalculate();
            });
    };

    // The arithmetic lives in lib/tripEstimate so the public "Plan my trip"
    // dialog computes the same number from the same inputs.
    const clientSideCalculate = () => {
        const result = estimateTrip(tournamentPricing, {
            matches: allFixtures.filter(m => selectedMatchIds.includes(m.id)),
            quickEstimate,
            quickMatches: quickEstimateMatches,
            quickKnockoutPct: quickEstimateKnockoutPct,
            flightOrigin,
            flightClass,
            accommodation,
            nights,
            spendingTier,
            groupSize: travelGroupSize,
            includeInsurance,
            includeVisa,
            includeMerchandise: merchandisePerMatch,
            hosts: tournament?.hosts || [],
            currency,
            realFlightPrice,
            realHotelPrice,
        });

        setBreakdown(result.breakdown);
        setEstimatedCost(result.total);
        setLoading(false);
        setShowResults(true);
        trackUsage(result.matchCount, result.total);
    };

    const trackUsage = (matchCount, costKes) => {
        axios.post(route('analytics.track'), {
            event: 'calculator_use_v2',
            data: {
                match_count: matchCount,
                nights,
                origin: flightOrigin,
                group_size: travelGroupSize,
                spending_tier: spendingTier,
                cost_kes: costKes,
            }
        }).catch(() => {});
    };

    const saveBudget = () => {
        if (budgetToEdit) {
            setItineraryName(budgetToEdit.name);
            submitSave(budgetToEdit.name);
        } else {
            setItineraryName(`My ${tournament?.short_name || 'Tournament'} Trip`);
            setShowNamingModal(true);
        }
    };

    const submitSave = (name) => {
        setSaving(true);
        
        const data = {
            id: budgetToEdit ? budgetToEdit.id : null,
            name: name,
            total_cost: estimatedCost,
            // Sprint 28 — everything in `breakdown` and `total_cost` is
            // expressed in this currency, so downstream surfaces (saved
            // itineraries, loan applications, admin queue) can display
            // the same amount the fan saw at Save time.
            currency: currency,
            match_ids: selectedMatchIds,
            accommodation_level: accommodation,
            flight_class: flightClass,
            breakdown: breakdown,
            nights: nights,
            tournament_id: initialTournamentId || tournament?.id || null,
            // Carry the package origin so bookings + sold_count can be
            // tracked when the fan confirms this itinerary later.
            package_id: selectedPackage?.id || null,
        };

        router.post(route('fan.budget.save'), data, {
            onSuccess: () => {
                setSaving(false);
                setShowNamingModal(false);
                toast.success(budgetToEdit ? 'Itinerary updated successfully!' : 'Itinerary saved successfully! You will receive an official budget and confirmation from our partners shortly.');
            },
            onError: (errors) => {
                // Say what was wrong and take the fan to the step that sets
                // it, rather than a generic failure (Sprint 69).
                setSaving(false);
                setShowNamingModal(false);
                toast.error(saveErrorMessage(errors));
                const step = saveErrorStep(errors);
                if (step !== null) {
                    setShowResults(false);
                    setWizardStep(step);
                }
            }
        });
    };


    // Reset wizard
    const resetWizard = () => {
        setWizardStep(1);
        setSelectedMatchIds([]);
        setSelectedStadiums([]);
        setSelectedStages([]);
        setSelectedTeams([]);
        setSelectedCountries([]);
        setFilteredMatches([]);
        setShowResults(false);
        setBreakdown({});
        setQuickEstimate(false);
        setSelectedFlight(null);
        setSelectedHotel(null);
        setRealFlightPrice(null);
        setRealHotelPrice(null);
    };

    // Get country flag code for image path
    const getCountryFlagCode = (country) => {
        const lower = country.toLowerCase();
        return countryFlagMap[lower] || TEAM_CODES[country] || null;
    };

    const getCountryFlagImg = (country) => {
        const code = getCountryFlagCode(country);
        if (!code || code === 'TBD') return null;
        const basePath = window.location.pathname.includes('/TFE/') ? '/TFE/public' : '';
        return `${basePath}/assets/Flags/${code}.png`;
    };

    // Load saved budget
    const loadBudget = (budget) => {
        setEstimatedCost(Number(budget.total_cost));
        // Sprint 28 — restore the currency the saved budget was built in
        // so the reopened plan matches the amount the fan saved.
        if (budget.currency) setCurrency(budget.currency);
        setSelectedMatchIds(budget.match_ids || []);
        setAccommodation(budget.accommodation_level);
        setFlightClass(budget.flight_class);
        setFlightOrigin(budget.flight_origin || 'north_america'); // Load origin
        setBreakdown(budget.breakdown || {});
        setNights(budget.nights || 7);
        
        setShowResults(true);
        setWizardStep(3); // Go to results/final step
        setShowSavedBudgets(false); // Close dropdown
    };


    const showStart = !stepByStep && !budgetToEdit && !plannerEstimate && !showResults
        && !arrivedWithMatch && (savedBudgets || []).length === 0 && wizardStep === 0;

    // Nothing is priced until there is something to price: a package, a
    // match, a planner estimate or a saved plan. Before that the totals read
    // "—" rather than "$0.00 · 7 days", which contradicted itself.
    const hasPick = Boolean(selectedPackage || selectedMatchIds.length || plannerEstimate || budgetToEdit || showResults);

    // Switching currency re-scales what is already priced, so nothing has to be calculated again.
    const changeCurrency = (next) => {
        const scale = getRateForCurrency(tournamentPricing, next) / (rate || 1);
        setEstimatedCost((c) => c * scale);
        setBreakdown((b) => Object.fromEntries(Object.entries(b || {}).map(([k, v]) => [k, (v || 0) * scale])));
        setCurrency(next);
    };

    const quickPlan = () => openTripPlanner({ tournamentId: initialTournamentId || tournament?.id });
    const filters = [
        [selectedCountries, 'countries'], [selectedStadiums, 'stadiums'], [selectedStages, 'stages'], [selectedTeams, 'teams'],
    ].filter(([list]) => list.length).map(([list, name]) => `${list.length} ${name}`);
    const answered = savedBudgets.find((b) => b.is_active && b.partner_status && b.partner_status !== 'pending');

    const back = (step) => (
        <button type="button" className="tfe-btn" onClick={() => setWizardStep(step)}>
            <i className="fas fa-arrow-left" aria-hidden="true" /> Back
        </button>
    );

    // The card's heading and foot, by step: what this step asks, and the way on.
    const steps = {
        0: { title: 'Start with a package or build your own', description: 'A fixed-price package, or a trip from scratch.' },
        1: { title: 'Which matches?', description: 'Narrow them down, or see them all.', footer: hasPackageStep && <div className="dash-save">{back(0)}</div> },
        2: {
            title: 'Pick your matches',
            description: `${filteredMatches.length} found · ${selectedMatchIds.length} selected`,
            footer: (
                <div className="dash-save">
                    {back(1)}
                    <button type="button" className="tfe-btn tfe-btn--filled" disabled={!selectedMatchIds.length} onClick={() => setWizardStep(3)}>
                        {selectedMatchIds.length ? `Continue with ${selectedMatchIds.length} ${selectedMatchIds.length === 1 ? 'match' : 'matches'}` : 'Pick a match to continue'}
                    </button>
                </div>
            ),
        },
        3: { title: 'How you travel', description: 'Nine short questions.', footer: <div className="dash-save">{back(quickEstimate ? 1 : 2)}</div> },
        4: {
            title: 'Flights and stay',
            description: 'Live prices. Pick what you like, or skip it and use our estimates.',
            footer: (
                <div className="dash-save">
                    {back(3)}
                    <button type="button" className="tfe-btn tfe-btn--filled" onClick={calculateBudget} disabled={loading}>
                        {loading ? 'Calculating…' : 'Calculate my budget'}
                    </button>
                </div>
            ),
        },
    };
    const card = showStart
        ? { title: 'Your first plan' }
        : showResults
            ? {
                title: 'Your budget',
                description: 'What the trip costs, part by part.',
                footer: (
                    <div className="dash-save">
                        <button type="button" className="tfe-btn" onClick={() => setShowItinerary(true)}>
                            <i className="fas fa-file-alt" aria-hidden="true" /> View itinerary
                        </button>
                        <button type="button" className="tfe-btn tfe-btn--filled" onClick={saveBudget} disabled={saving}>{saving ? 'Saving…' : 'Save itinerary'}</button>
                    </div>
                ),
            }
            : steps[wizardStep];

    return (
        <FanLayout title="Budget calculator">
            <DashboardPage
                hero={{
                    title: 'Budget calculator',
                    subtitle: `What your ${tournament?.short_name || 'tournament'} trip will cost, as you plan it.`,
                    breadcrumbs: [{ label: 'Plan a trip' }],
                }}
                summary={<Figures items={[
                    { label: 'Estimated cost', value: hasPick ? formatMoney(estimatedCost, currency) : '—' },
                    { label: 'Matches', value: quickEstimate ? `~${quickEstimateMatches}` : selectedMatchIds.length },
                    { label: 'Nights', value: hasPick ? nights : '—' },
                ]} />}
                toolbar={{ actions: [
                    { id: 'saved', label: `Saved itineraries (${savedBudgets.length})`, icon: 'fa-folder-open', hidden: !savedBudgets.length, onClick: () => setShowSavedBudgets(true) },
                    { id: 'reset', label: 'Start over', icon: 'fa-redo', hidden: !showResults, onClick: resetWizard },
                    { id: 'quick', label: 'Quick plan', icon: 'fa-bolt', variant: 'primary', hidden: Boolean(budgetToEdit) || showResults, onClick: quickPlan },
                ] }}
                panel={{
                    title: 'Your trip',
                    icon: 'fa-suitcase-rolling',
                    content: (
                        <div className="dash-blocks">
                            {!hasPick && <p className="calc-stats-hint">Pick a package or your matches to see your estimate.</p>}
                            {hasPick && !showStart && (
                                <CalculatorRecap
                                    packageName={selectedPackage?.name}
                                    matchCount={quickEstimate ? quickEstimateMatches : selectedMatchIds.length}
                                    quickEstimate={quickEstimate}
                                    nights={nights}
                                    travellers={travelGroupSize}
                                    estimate={estimatedCost}
                                    currency={currency}
                                    onJump={(step) => { setShowResults(false); setWizardStep(step === 2 && quickEstimate ? 3 : step); }}
                                />
                            )}
                            <div className="tfe-form-field">
                                <label htmlFor="calc-currency" className="tfe-form-label">Show prices in</label>
                                <select id="calc-currency" className="tfe-select" value={currency} onChange={(e) => changeCurrency(e.target.value)}>
                                    {SUPPORTED_CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}, {c.label}</option>)}
                                </select>
                            </div>
                            {answered && (
                                <DashboardSection title="From your partner" href={route('fan.itineraries')} actionLabel="My plans">
                                    <p className="dash-note">
                                        {answered.partner_status === 'approved' ? `${answered.name} is approved.` : `There is a new price for ${answered.name}.`}
                                        {answered.partner_cost > 0 && ` ${formatMoney(answered.partner_cost, answered.currency || currency)}.`}
                                    </p>
                                </DashboardSection>
                            )}
                        </div>
                    ),
                }}
                card={card}
            >
                {/* A first plan: the three-question planner is the way in, the
                    full wizard the alternative. It is hidden, not unmounted. */}
                {showStart && (
                    <div className="calc-start">
                        <h3 className="calc-start__title">Get an estimate in three questions</h3>
                        <p className="dash-text">Where you fly from, how many of you, how long. You get a price and the partner packages that fit, and can book in one more tap.</p>
                        <div className="dash-actions">
                            <button type="button" className="tfe-btn tfe-btn--filled" onClick={quickPlan}><i className="fas fa-bolt" aria-hidden="true" /> Quick plan</button>
                            <button type="button" className="tfe-btn" onClick={() => setStepByStep(true)}><i className="fas fa-list-ol" aria-hidden="true" /> Build it step by step</button>
                        </div>
                    </div>
                )}

                <div className="calc-wizard dash-blocks" hidden={showStart}>
                    {/* The package step only counts when there are packages: a
                        step nobody can visit would misreport how far along they are. */}
                    <StepFlow variant="inline" steps={wizardStepLabels} cursor={wizardCursor} />

                    {plannerEstimate && !budgetToEdit && !showResults && (
                        <div className="dash-next planner-carry">
                            <i className="fas fa-bolt" aria-hidden="true" />
                            <div className="dash-next__words">
                                <strong>Your estimate: {formatMoney(plannerEstimate.total_cost, plannerEstimate.currency || 'USD')}</strong>
                                <span>{plannerEstimate.group_size} traveller{plannerEstimate.group_size > 1 ? 's' : ''} · {plannerEstimate.nights} nights. Compare it with the partner packages below.</span>
                            </div>
                            <button type="button" className="tfe-btn" onClick={applyPlannerEstimate}>Save my estimate as a plan</button>
                        </div>
                    )}
                    {!showResults && selectedPackage && wizardStep > 0 && (
                        <div className="dash-next">
                            <i className="fas fa-gift" aria-hidden="true" />
                            <div className="dash-next__words">
                                <strong>Based on {selectedPackage.name}</strong>
                                <span>Fixed price {formatMoney(selectedPackage.base_price, selectedPackage.currency || 'USD')}. Change anything you like.</span>
                            </div>
                            <button type="button" className="tfe-btn tfe-btn--sm" onClick={() => { setSelectedPackage(null); setWizardStep(0); }}>Change starting point</button>
                        </div>
                    )}

                    {!showResults && wizardStep === 0 && hasPackageStep && (
                        <PackagePicker packages={packages} onPickPackage={handlePickPackage} onBuildCustom={handleBuildCustom} />
                    )}

                    {!showResults && wizardStep === 1 && (
                        <>
                            <p className="dash-text">
                                {filters.length ? `Filtered by ${filters.join(', ')}.` : 'No filters yet, so you see every match.'}
                                {favoriteMatches.length > 0 && ` You have ${favoriteMatches.length} favourite${favoriteMatches.length === 1 ? '' : 's'} from the match schedule.`}
                            </p>
                            <div className="dash-actions">
                                <button type="button" className="tfe-btn tfe-btn--filled" onClick={() => { setFilteredMatches(allFixtures); setWizardStep(2); }}>
                                    Show all matches ({allFixtures.length})
                                </button>
                                <button type="button" className="tfe-btn" onClick={openFilterModal}><i className="fas fa-filter" aria-hidden="true" /> Choose filters</button>
                                {favoriteMatches.length > 0 && (
                                    <button type="button" className="tfe-btn" onClick={startWithFavorites}><i className="fas fa-star" aria-hidden="true" /> Start from favourites</button>
                                )}
                                <button type="button" className="tfe-btn" onClick={() => { setQuickEstimate(true); setWizardStep(3); }}>
                                    <i className="fas fa-bolt" aria-hidden="true" /> No matches yet, just estimate
                                </button>
                            </div>
                        </>
                    )}

                    {!showResults && wizardStep === 2 && (
                        <div className="matches-grid">
                            {filteredMatches.map((match) => (
                                <MatchCard
                                    key={match.id}
                                    match={match}
                                    isSelected={selectedMatchIds.includes(match.id)}
                                    onToggleSelect={() => toggleMatch(match.id)}
                                    mode="calculator"
                                    conflictLabel={selectedMatchIds.includes(match.id) && getMatchConflict(match.id) ? 'Schedule conflict' : null}
                                />
                            ))}
                        </div>
                    )}

                    {!showResults && wizardStep === 3 && (
                        <>
                        {quickEstimate && (
                            <div className="mb-3">
                                <div className="preference-group full-width">
                                    <label><i className="fas fa-futbol"></i> Expected Matches</label>
                                    <div className="range-slider-container">
                                        <input
                                            type="range"
                                            className="range-slider"
                                            min="1" max="15"
                                            value={quickEstimateMatches}
                                            onChange={(e) => setQuickEstimateMatches(parseInt(e.target.value))}
                                        />
                                        <span className="range-value">{quickEstimateMatches} Matches</span>
                                    </div>
                                    <label className="mt-2 calc-sublabel">
                                        <i className="fas fa-percentage me-1"></i>
                                        Knockout stage %: {quickEstimateKnockoutPct}%
                                    </label>
                                    <div className="range-slider-container">
                                        <input
                                            type="range"
                                            className="range-slider"
                                            min="0" max="100" step="10"
                                            value={quickEstimateKnockoutPct}
                                            onChange={(e) => setQuickEstimateKnockoutPct(parseInt(e.target.value))}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        <TravelPreferencesWizard
                            tournamentPricing={tournamentPricing}
                            initialData={{
                                region: null,
                                country: null,
                                flightOrigin: flightOrigin,
                                flightClass,
                                accommodation,
                                nights,
                                spendingTier,
                                travelGroupSize,
                                includeInsurance,
                                includeVisa,
                                includeMerchandise: merchandisePerMatch,
                            }}
                            onComplete={(prefs) => {
                                setFlightOrigin(prefs.flightOrigin || flightOrigin);
                                setFlightClass(prefs.flightClass);
                                setAccommodation(prefs.accommodation);
                                setNights(prefs.nights);
                                setSpendingTier(prefs.spendingTier);
                                setTravelGroupSize(prefs.travelGroupSize);
                                setIncludeInsurance(prefs.includeInsurance);
                                setIncludeVisa(prefs.includeVisa);
                                setMerchandisePerMatch(prefs.includeMerchandise);
                                setWizardStep(4);
                            }}
                        />
                        </>
                    )}

                    {!showResults && wizardStep === 4 && (
                        <>
                        {(() => {
                            // Derive both sides of the flight/hotel search from the active
                            // tournament (Sprint 44). Departure = the picked flight-origin's
                            // IATA (config now ships `code`); arrival = the first selected
                            // match's venue city, falling back to the tournament's first
                            // host country. Same city drives the hotel search.
                            const origins = getFlightOrigins(tournamentPricing);
                            const originData = origins.find(o => o.id === flightOrigin) || origins[0];
                            const departureIata = iataForOrigin(originData);
                            const firstSelectedVenue = allFixtures.find(m => selectedMatchIds.includes(m.id))?.venue || null;
                            const arrivalIata = iataForDestination(tournament, firstSelectedVenue);
                            const destinationCity = destinationCityForHotel(tournament, firstSelectedVenue);
                            const now = new Date();
                            const outbound = new Date(now);
                            outbound.setMonth(outbound.getMonth() + 3);
                            const inbound = new Date(outbound);
                            inbound.setDate(inbound.getDate() + nights);
                            const outboundDate = outbound.toISOString().split('T')[0];
                            const returnDate = inbound.toISOString().split('T')[0];

                            return (
                                <div className="picker-grid">
                                    <div>
                                        <FlightSelector
                                            departureId={departureIata}
                                            arrivalId={arrivalIata}
                                            outboundDate={outboundDate}
                                            returnDate={returnDate}
                                            adults={travelGroupSize}
                                            onFlightSelected={(flight) => {
                                                setSelectedFlight(flight);
                                                setRealFlightPrice(flight.price_usd);
                                            }}
                                            selectedFlight={selectedFlight}
                                        />
                                    </div>

                                    <div>
                                        <HotelSelector
                                            city={destinationCity}
                                            checkIn={outboundDate}
                                            checkOut={returnDate}
                                            adults={travelGroupSize}
                                            onHotelSelected={(hotel) => {
                                                setSelectedHotel(hotel);
                                                setRealHotelPrice(hotel.price_per_night_usd);
                                            }}
                                            selectedHotel={selectedHotel}
                                        />
                                    </div>
                                </div>
                            );
                        })()}
                            {(selectedFlight || selectedHotel) && (
                                <p className="dash-note" role="status">
                                    {[selectedFlight && `Flight ${formatMoney(realFlightPrice)} a person`, selectedHotel && `Hotel ${formatMoney(realHotelPrice)} a night`].filter(Boolean).join(' · ')}
                                </p>
                            )}
                        </>
                    )}

                    {/* Loaded only once there is a result: recharts, the map and the seat map. */}
                    {showResults && (
                    <Suspense fallback={<SkeletonSlab />}>
                        <CalculatorResults
                            estimatedCost={estimatedCost}
                            currency={currency}
                            rate={rate}
                            breakdown={breakdown}
                            budgetToEdit={budgetToEdit}
                            selectedMatches={selectedMatches}
                            matchCount={quickEstimate ? quickEstimateMatches : selectedMatchIds.length}
                            nights={nights}
                            accommodation={accommodation}
                            flightOrigin={flightOrigin}
                            flightClass={flightClass}
                            travelGroupSize={travelGroupSize}
                            selectedFlight={selectedFlight}
                            selectedHotel={selectedHotel}
                            realFlightPrice={realFlightPrice}
                            realHotelPrice={realHotelPrice}
                            pricing={tournamentPricing}
                            tournament={tournament}
                            venueImageFor={venueImageFor}
                            venueBowls={orderedVenueBowls}
                            financePartners={financePartners}
                            savedBudgets={savedBudgets}
                        />
                    </Suspense>
                    )}
                </div>
            </DashboardPage>

            <TripPlannerDialog />
            <TfeModal open={showSavedBudgets} onClose={() => setShowSavedBudgets(false)} label="Budget calculator" title="Saved itineraries" subheading="Open one to see its costs or carry on with it.">
                <ul className="dash-records">
                    {savedBudgets.map((b) => (
                        <li key={b.id}>
                            <button type="button" className="dash-record" onClick={() => loadBudget(b)}>
                                <span className="dash-record__icon"><i className="fas fa-route" aria-hidden="true" /></span>
                                <span className="dash-record__main">
                                    <span className="dash-record__title">{b.name}</span>
                                    <span className="dash-record__text">{formatMoney(b.total_cost, b.currency || 'USD')} · {b.nights} nights</span>
                                </span>
                                <span className="dash-record__end">{statusLabel(b.partner_status || 'pending')}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            </TfeModal>

            <MatchFilterDialog
                open={showFilterModal}
                onClose={closeFilterModal}
                tab={filterTab}
                onTabChange={setFilterTab}
                hosts={tournament?.hosts || []}
                flagFor={getCountryFlagImg}
                venues={allVenues}
                venueImageFor={venueImageFor}
                stages={allStages}
                teams={teams}
                favoriteMatches={favoriteMatches}
                selectedCountries={selectedCountries}
                selectedStadiums={selectedStadiums}
                selectedStages={selectedStages}
                selectedTeams={selectedTeams}
                selectedMatchIds={selectedMatchIds}
                onToggleCountry={toggleCountry}
                onToggleStadium={toggleStadium}
                onToggleStage={toggleStage}
                onToggleTeam={toggleTeam}
                onToggleMatch={toggleMatch}
                onApply={applyFilters}
                onUseFavorites={() => { closeFilterModal(); startWithFavorites(); }}
            />

            {/* Save-itinerary dialog — Sprint 44 rewrite. The old hand-rolled
                overlay had an unstyled name input and inconsistent buttons; this
                one runs on TfeModal + the shared tfe-input primitive so it reads
                as one system with the rest of the dashboard's dialogs. */}
            <TfeModal
                open={showNamingModal}
                title="Save this itinerary"
                onClose={() => setShowNamingModal(false)}
                size="sm"
                footer={
                    <div className="d-flex justify-content-end gap-2 w-100">
                        <button
                            type="button"
                            className="tfe-btn"
                            onClick={() => setShowNamingModal(false)}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="tfe-btn tfe-btn--filled"
                            onClick={() => itineraryName.trim() && submitSave(itineraryName)}
                            disabled={!itineraryName.trim() || saving}
                        >
                            {saving ? (
                                'Saving…'
                            ) : (
                                'Save itinerary'
                            )}
                        </button>
                    </div>
                }
            >
                <div className="tfe-form-field">
                    <label className="tfe-form-label" htmlFor="itinerary-name">Itinerary name</label>
                    <input
                        id="itinerary-name"
                        type="text"
                        className="tfe-input"
                        value={itineraryName}
                        onChange={(e) => setItineraryName(e.target.value)}
                        placeholder={`e.g., My ${tournament?.short_name || 'tournament'} trip`}
                        autoFocus
                        maxLength={80}
                        onKeyDown={(e) => e.key === 'Enter' && itineraryName.trim() && submitSave(itineraryName)}
                    />
                    <p className="tfe-form-help">
                        This label shows up on your saved-itineraries list and any partner
                        proposals routed against this plan.
                    </p>
                </div>
                <div className="tfe-slab tfe-slab--flush mt-3 calc-save-summary">
                    <div className="d-flex justify-content-between align-items-center gap-3 flex-wrap">
                        <div className="d-flex flex-column">
                            <span className="calc-save-summary__label">Total</span>
                            <span className="calc-save-summary__value">
                                {formatMoney(estimatedCost, currency)}
                            </span>
                        </div>
                        <div className="text-end text-white-50 small">
                            {selectedMatchIds.length} {selectedMatchIds.length === 1 ? 'match' : 'matches'}
                            {' · '}{nights} {nights === 1 ? 'night' : 'nights'}
                            <br />
                            {tournament?.short_name || 'Tournament'}
                        </div>
                    </div>
                </div>
            </TfeModal>

            {showItinerary && (
                <Suspense fallback={null}>
                <ItineraryPrintView
                    onClose={() => setShowItinerary(false)}
                    tournament={tournament}
                    selectedMatches={selectedMatches}
                    selectedFlight={selectedFlight}
                    selectedHotel={selectedHotel}
                    breakdown={breakdown}
                    estimatedCost={estimatedCost}
                    currency={currency}
                    nights={nights}
                    travelGroupSize={travelGroupSize}
                    spendingTier={spendingTier}
                />
                </Suspense>
            )}

            {/* Mounted conditionally and keyed — useForm reads its initial
                values on FIRST mount only (Sprint 57). */}
            {declareFor && institution && (
                <SchoolGroupWizard
                    key={declareFor.id}
                    open
                    itinerary={declareFor}
                    institution={institution}
                    onClose={() => setDeclareFor(null)}
                />
            )}

        </FanLayout>
    );
}
