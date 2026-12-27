import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import '../../../css/fan/tour.css';

export default function FanTutorial({ steps, tutorialId = 'fan_dashboard_tutorial' }) {
    const [currentStep, setCurrentStep] = useState(0);
    const [isVisible, setIsVisible] = useState(false);
    const [position, setPosition] = useState({ top: 0, left: 0, width: 0, height: 0 });
    const [tooltipPosition, setTooltipPosition] = useState('bottom');
    const [tooltipCoords, setTooltipCoords] = useState({ x: 0, y: 0 });
    const [arrowPos, setArrowPos] = useState({ left: 20 });

    useEffect(() => {
        const checkStart = () => {
            const hasSeenTutorial = localStorage.getItem(tutorialId);
            if (!hasSeenTutorial) {
                if (window.tfeLoaderFinished === true) {
                     setIsVisible(true);
                }
            }
        };

        const handleLoaderFinished = () => {
            const hasSeenTutorial = localStorage.getItem(tutorialId);
            if (!hasSeenTutorial) {
                setIsVisible(true);
            }
        };

        const handleManualStart = () => {
            setCurrentStep(0);
            setIsVisible(true);
            localStorage.removeItem(tutorialId);
        };

        checkStart();

        window.addEventListener('tfeLoaderFinished', handleLoaderFinished);
        window.addEventListener('startFanTutorial', handleManualStart);

        return () => {
             window.removeEventListener('tfeLoaderFinished', handleLoaderFinished);
             window.removeEventListener('startFanTutorial', handleManualStart);
        };
    }, [tutorialId]);

    useEffect(() => {
        if (!isVisible || currentStep >= steps.length) return;

        const targetId = steps[currentStep].target;
        let animationFrameId;

        const scrollToTarget = () => {
             const targetElement = document.getElementById(targetId);
             if (targetElement) {
                targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
             }
        };

        scrollToTarget();

        const updatePosition = () => {
            const targetElement = document.getElementById(targetId);
            if (targetElement) {
                const rect = targetElement.getBoundingClientRect();
                
                setPosition({
                    top: rect.top,
                    left: rect.left,
                    width: rect.width,
                    height: rect.height
                });

                const spaceAbove = rect.top;
                const spaceBelow = window.innerHeight - rect.bottom;
                const spaceRight = window.innerWidth - rect.right;
                const spaceLeft = rect.left;

                let newPos = 'bottom';
                if (spaceBelow > 220) newPos = 'bottom';
                else if (spaceAbove > 220) newPos = 'top';
                else if (spaceRight > 320) newPos = 'right';
                else if (spaceLeft > 320) newPos = 'left';
                else newPos = 'bottom'; // Fallback

                setTooltipPosition(newPos);

                // Calculate exact tooltip coordinates to keep in viewport
                let x = 0;
                let y = 0;
                let arrowL = 20;
                const tooltipW = 300;
                const tooltipH = 200; // Approx max height
                const margin = 16;
                const viewportMargin = 10;

                if (newPos === 'bottom') {
                    y = rect.bottom + margin;
                    x = rect.left;
                } else if (newPos === 'top') {
                    y = rect.top - margin; // TranslateY(-100%) handled in style or here? Let's use style for simplicity or calc here.
                    // If we use style transform, y is the geometric anchor.
                    // Let's stick to the previous transform logic for top/bottom but FIX x.
                    x = rect.left;
                } else if (newPos === 'right') {
                   x = rect.right + margin;
                   y = rect.top;
                } else if (newPos === 'left') {
                   x = rect.left - tooltipW - margin;
                   y = rect.top;
                }

                // Clamp X (Horizontal)
                if (newPos === 'top' || newPos === 'bottom') {
                     // Check right edge
                     if (x + tooltipW > window.innerWidth - viewportMargin) {
                         const diff = (x + tooltipW) - (window.innerWidth - viewportMargin);
                         x -= diff;
                     }
                     // Check left edge
                     if (x < viewportMargin) {
                         x = viewportMargin;
                     }

                     // Calculate arrow relative to tooltip
                     // Arrow should point to center of target
                     const centerOfTarget = rect.left + (rect.width / 2);
                     arrowL = centerOfTarget - x - 6; // 6 is half arrow width
                     
                     // Clamp arrow to keep it inside tooltip rounded corners
                     arrowL = Math.max(12, Math.min(tooltipW - 24, arrowL));
                }
                
                setTooltipCoords({ x, y });
                setArrowPos({ left: arrowL });
            }
            
            animationFrameId = requestAnimationFrame(updatePosition);
        };

        animationFrameId = requestAnimationFrame(updatePosition);
        
        return () => {
            cancelAnimationFrame(animationFrameId);
        };
    }, [currentStep, isVisible, steps]);

    const handleNext = () => {
        if (currentStep < steps.length - 1) {
            setCurrentStep(currentStep + 1);
        } else {
            completeTutorial();
        }
    };

    const handlePrev = () => {
        if (currentStep > 0) {
            setCurrentStep(currentStep - 1);
        }
    };

    const handleSkip = () => {
        completeTutorial();
    };

    const completeTutorial = () => {
        localStorage.setItem(tutorialId, 'true');
        setIsVisible(false);
    };

    if (!isVisible) return null;

    const currentStepData = steps[currentStep];

    const { top, left, width, height } = position;
    const right = left + width;
    const bottom = top + height;
    return createPortal(
        <div className="fan-tour">
            <div
                className="fan-tour__shade"
                style={{ clipPath: `polygon(0 0, 0 100%, ${left}px 100%, ${left}px ${top}px, ${right}px ${top}px, ${right}px ${bottom}px, ${left}px ${bottom}px, ${left}px 100%, 100% 100%, 100% 0)` }}
            />
            <div className="fan-tour__spot" style={{ top: top - 4, left: left - 4, width: width + 8, height: height + 8 }} />
            <div className={`fan-tour__card fan-tour__card--${tooltipPosition}`} style={{ top: tooltipCoords.y, left: tooltipCoords.x }} role="dialog" aria-label={currentStepData.title}>
                <h2>{currentStepData.title}</h2>
                <p>{currentStepData.content}</p>
                <div className="fan-tour__foot">
                    <span>Step {currentStep + 1} of {steps.length}</span>
                    {currentStep > 0 && <button type="button" className="tfe-btn tfe-btn--sm" onClick={handlePrev}>Back</button>}
                    <button type="button" className="tfe-btn tfe-btn--sm" onClick={handleSkip}>Skip</button>
                    <button type="button" className="tfe-btn tfe-btn--sm tfe-btn--filled" onClick={handleNext}>
                        {currentStep === steps.length - 1 ? 'Finish' : 'Next'}
                    </button>
                </div>
                <span className="fan-tour__arrow" style={{ left: arrowPos.left }} />
            </div>
        </div>,
        document.body
    );
}
