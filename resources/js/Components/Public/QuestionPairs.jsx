import React from 'react';
import { Eyebrow } from '@okjt/site';
import { LEAD, TallPairs } from '@okjt/site/studio';

/** The big question cards, from a config `questions` block. */
export default function QuestionPairs({ questions }) {
    return (
        <TallPairs
            id="questions"
            intro={<><Eyebrow>{questions.eyebrow}</Eyebrow><h2 className={`mt-4 ${LEAD} text-ink`}>{questions.lead}</h2></>}
            cards={questions.cards}
        />
    );
}
