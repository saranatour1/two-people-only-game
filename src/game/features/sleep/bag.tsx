import { BottleBag } from './things'

/** What you carry through town, depending on how much you have found. */
export const SmallBag = () => <BottleBag size={0} />
export const BigBag = () => <BottleBag size={1} />
export const HugeBag = () => <BottleBag size={2} />
