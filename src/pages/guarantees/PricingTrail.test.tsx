import { render, screen } from '@testing-library/react';
import { PricingTrail } from './PricingTrail';

describe('PricingTrail', () => {
  it('shows Pool size and available capacity against the Pool NAV, with the values as priced', () => {
    render(
      <PricingTrail
        priced={{
          underwriting: { poolSize: '12000', availableCapacity: '2000', poolMultiplier: '4', concentrationRatio: '0.05', liquidityRatio: '0.4', liquidityRatioCalculated: true }
        }}
      />
    );
    expect(screen.getByText('Pool size (Pool NAV)')).toBeInTheDocument();
    expect(screen.getByText('Available capacity (money we can guarantee − outstanding)')).toBeInTheDocument();
    expect(screen.getByText('Multiplier, min(1 ÷ DR, SF)')).toBeInTheDocument();
    expect(screen.getByText('4 ×')).toBeInTheDocument();
    expect(screen.queryByText(/Pool utilization limit/)).not.toBeInTheDocument();
    expect(screen.queryByText('Net available backing (NAB)')).not.toBeInTheDocument();
    expect(screen.getByText(/as this was priced/)).toHaveTextContent('Liquidity ratio = Liquid Funds ÷ Pool NAV');
  });

  it('keeps the limit an older quote was priced with, and shows no multiplier for it', () => {
    render(<PricingTrail priced={{ underwriting: { poolSize: '12000', availableCapacity: '2000', poolUtilizationLimit: '1.5' } }} />);
    expect(screen.getByText('Available capacity (Pool NAV × limit − outstanding)')).toBeInTheDocument();
    expect(screen.getByText('Pool utilization limit then')).toBeInTheDocument();
    expect(screen.getByText('150%')).toBeInTheDocument();
    expect(screen.queryByText(/^Multiplier/)).not.toBeInTheDocument();
  });
});
