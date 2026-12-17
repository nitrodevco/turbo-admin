import { useCallback } from 'react';

import { type TemplateComparison, templateImage } from '#/api/bundles';
import { Modal, ModalBody } from '#/components/Modal';
import { CompareFiles, type CompareImage, CompareWindows } from '#/pages/assets/compareParts';

/** The two copies compared, as an image's captions name them. */
const SIDES = { before: 'now', after: 'Habbo\'s' };

const Stamp = ({ stamp }: { stamp: string | null }) => <span className="font-mono">{stamp ?? '-'}</span>;

/** The release each copy was built from: one side only for a library added (0) or removed (2). */
const Versions = ({ compared: { change, stampBefore, stampAfter } }: { compared: TemplateComparison }) => {
    switch (change) {
        case 0: return <>New in Habbo's <Stamp stamp={stampAfter} />: the hotel has no templates of it yet.</>;
        case 2: return <>Built from <Stamp stamp={stampBefore} />. Habbo's release no longer has it: taking the templates in removes it.</>;
        default: return <>The hotel's templates now <Stamp stamp={stampBefore} /> → Habbo's <Stamp stamp={stampAfter} /></>;
    }
};

const Comparison = ({ compared }: { compared: TemplateComparison }) => {
    const { library } = compared;
    const image = useCallback<CompareImage>((name, side) => templateImage(library, name, side === 'before' ? 'hotel' : 'habbo'), [ library ]);

    return (
        <ModalBody>
            <p className="text-xs text-muted"><Versions compared={compared} /></p>
            {compared.windows.length > 0 && <CompareWindows windows={compared.windows} />}
            {compared.entries.length > 0 && <CompareFiles entries={compared.entries} total={compared.entriesChanged} image={image} sides={SIDES} />}
        </ModalBody>
    );
};

/** What taking in a waiting library of Habbo's window templates would change of the hotel's; closed without one. */
export const TemplateCompareModal = ({ compared, onClose }: { compared: TemplateComparison | undefined; onClose: () => void }) => (
    <Modal open={compared !== undefined} onClose={onClose} title={`Compare ${compared?.library ?? ''}`} className="sm:h-fit! sm:max-w-3xl">
        {compared && <Comparison compared={compared} />}
    </Modal>
);
