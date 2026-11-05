"""Price-only analysis of a recorded stock purchase, using split-normalized closes."""

from datetime import date
from decimal import Decimal
import math
from fractions import Fraction

from backtesting import money


def analyze_purchase(bars, splits, symbol, buy_date, buy_price, quantity, allow_no_close=False):
    sessions = [bar for bar in bars if bar['date'] >= buy_date.isoformat()]
    if not sessions and not allow_no_close:
        raise ValueError('The price source has no sessions after this purchase date.')
    if sessions and (date.fromisoformat(sessions[0]['date']) - buy_date).days > 7:
        raise ValueError('The purchase predates available listed price history. A reliable peak/loss calculation is unavailable.')
    if any(bar['close'] <= 0 or not math.isfinite(bar['close']) for bar in sessions):
        raise ValueError('The source supplied invalid closing prices.')
    multiplier = Fraction(1)
    for split in splits:
        if split['date'] > buy_date.isoformat():
            numerator = Fraction(str(split['numerator']))
            denominator = Fraction(str(split['denominator']))
            multiplier *= numerator / denominator
    current_shares = quantity * multiplier
    if current_shares > 10**12:
        raise ValueError('The source corporate actions exceed the supported position size.')
    if current_shares.denominator != 1:
        raise ValueError('A corporate action creates fractional shares. Cash-in-lieu accounting is required.')
    invested = buy_price * quantity
    current_shares = current_shares.numerator
    base = {
        'symbol': symbol, 'buy_date': buy_date, 'buy_price': buy_price,
        'original_shares': quantity, 'current_shares': current_shares, 'invested': invested,
        'scope': 'Price-only daily closing values. Dividends, fees, taxes, and intraday highs/lows are excluded.',
    }
    if not sessions:
        return dict(base, ending_value=None, pnl=None, return_pct=None, first_session=None,
                    as_of=None, peak=None, trough=None, best_historical_exit=None,
                    max_drawdown_pct=None, annualized_volatility_pct=None, curve=[])
    # Yahoo historical Close is split-normalized. Using equivalent current shares
    # reconstructs the position value across historical splits without double counting.
    curve = [{
        'date': bar['date'], 'value': money(Decimal(str(bar['close'])) * current_shares),
    } for bar in sessions]
    for point in curve:
        point['pnl'] = point['value'] - invested
    peak = max(curve, key=lambda point: point['value'])
    trough = min(curve, key=lambda point: point['value'])
    running_peak = invested
    drawdown = Decimal('0')
    for point in curve:
        running_peak = max(running_peak, point['value'])
        drawdown = max(drawdown, (running_peak - point['value']) / running_peak)
    returns = [sessions[index]['close'] / sessions[index - 1]['close'] - 1
               for index in range(1, len(sessions))]
    volatility = None
    if len(returns) >= 2:
        mean = sum(returns) / len(returns)
        variance = sum((value - mean) ** 2 for value in returns) / (len(returns) - 1)
        volatility = round(math.sqrt(variance * 252) * 100, 2)
    return {
        **base, 'ending_value': curve[-1]['value'], 'pnl': curve[-1]['pnl'],
        'return_pct': money(curve[-1]['pnl'] / invested * 100),
        'first_session': sessions[0]['date'], 'as_of': sessions[-1]['date'],
        'peak': peak, 'trough': trough,
        'best_historical_exit': peak, 'max_drawdown_pct': money(drawdown * 100),
        'annualized_volatility_pct': volatility, 'curve': curve,
    }


def compare_peers(primary, peers, buy_date, include_curve=False):
    all_bars = {primary['symbol']: primary['bars']}
    all_bars.update({peer['symbol']: peer['bars'] for peer in peers})
    histories = {symbol: {bar['date']: bar['close'] for bar in bars
                          if bar['date'] >= buy_date.isoformat()} for symbol, bars in all_bars.items()}
    common = set.intersection(*(set(values) for values in histories.values()))
    if len(common) < 2:
        return None
    dates = sorted(common)
    comparison = {
        'from': dates[0], 'through': dates[-1],
        'method': 'Split-adjusted price returns over the same common sessions; each stock starts at 100.',
        'returns': {symbol: round((values[dates[-1]] / values[dates[0]] - 1) * 100, 2)
                    for symbol, values in histories.items()},
    }
    if include_curve:
        comparison['series'] = [
            {'date': day, 'values': {symbol: round(values[day] / values[dates[0]] * 100, 2)
                                    for symbol, values in histories.items()}}
            for day in dates
        ]
        comparison['names'] = {stock['symbol']: stock.get('name', stock['symbol']) for stock in [primary, *peers]}
        comparison['sessions'] = len(dates)
    return comparison
