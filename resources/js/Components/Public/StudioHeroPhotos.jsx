import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/** The hero's photo when it changes: each one fades in over the last. */
export default function StudioHeroPhotos({ image }) {
    return (
        <AnimatePresence initial={false}>
            <motion.img
                key={image}
                src={image}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.2 }}
            />
        </AnimatePresence>
    );
}
