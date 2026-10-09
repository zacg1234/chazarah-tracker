export type QuarterTurnOut= {
    QuarterIndex: number;
    QuarterStart: string;
    QuarterEnd: string;
    IsActive: boolean;
    ObligationPerWeek: number;
    MinutesOwed: number; // owed so far (up to today)
    MinutesOwedFullQuarter: number; // owed for the whole quarter, start to end
    MinutesChazered: number;
    AmountPaid: number;
    FinalAmountOwed: number;
};