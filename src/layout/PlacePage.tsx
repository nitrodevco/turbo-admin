import type { ReactNode } from 'react';

import { PageBody, PageHeader } from '#/components/ui';

import { usePlace } from './nav';

/** A page with nothing in its header but what every page of its place has there: the place's name and tabs. */
export const PlacePage = ({ children }: { children: ReactNode }) => (
    <>
        <PageHeader {...usePlace()} />
        <PageBody>{children}</PageBody>
    </>
);
