"""Daily-bar simulation and allocation. All currency amounts are in INR."""

import csv
import hashlib
import io
import re
from bisect import bisect_left
from collections import deque
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_CEILING, ROUND_HALF_UP

CENT = Decimal('0.01')
ZERO = Decimal('0')
BASIS_POINTS = Decimal('10000')
ENGINE_VERSION = '1'
SYMBOL = re.compile(r'[A-Z0-9][A-Z0-9&_.-]{0,24}')


def money(value):
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


@dataclass(frozen=True)
class Bar:
    open: Decimal
    close: Decimal
    split: Decimal
    dividend: Decimal


def read_bars(source, symbols):
    """Read daily bars for the requested symbols and require aligned sessions."""
    reader = csv.DictReader(io.StringIO(source.lstrip('\ufeff')), strict=True)
    required = {'date', 'symbol', 'open', 'close'}
    history = {symbol: {} for symbol in symbols}
    try:
        columns = reader.fieldnames or ()
        if not required.issubset(columns) or len(columns) != len(set(columns)):
            raise ValueError('CSV needs unique date, symbol, open, and close columns.')
        for row in reader:
            if None in row:
                raise ValueError(f'Too many columns on CSV row {reader.line_num}.')
            symbol = (row['symbol'] or '').strip().upper()
            if symbol not in history:
                continue
            session = date.fromisoformat(row['date'] or '')
            if session in history[symbol]:
                raise ValueError(f'Duplicate bar for {symbol} on {session}.')
            prices = [Decimal(row[field] or '') for field in ('open', 'close')]
            split = Decimal(row.get('split_ratio') or '1')
            dividend = Decimal(row.get('dividend') or '0')
            if not all(value.is_finite() for value in (*prices, split, dividend)):
                raise ValueError(f'Non-finite value on CSV row {reader.line_num}.')
            if (any(not CENT <= value <= 10_000_000 or money(value) != value for value in prices)
                    or not Decimal('0.01') <= split <= 100 or split.quantize(Decimal('0.000001')) != split
                    or not ZERO <= dividend <= 10_000_000 or money(dividend) != dividend):
                raise ValueError(f'Invalid price or corporate action on CSV row {reader.line_num}.')
            history[symbol][session] = Bar(*prices, split, dividend)
    except (csv.Error, InvalidOperation) as exc:
        raise ValueError(f'Malformed CSV row {reader.line_num}.') from exc

    for symbol, bars in history.items():
        if not bars:
            raise ValueError(f'CSV has no bars for {symbol}.')
    return history


def allocate(positions, cash, prices, targets, fee_bps=0, slippage_bps=0, buy_only=False):
    """Sell first, then buy the largest shortfalls within the available cash."""
    positions = positions.copy()
    total = cash + sum(positions[symbol] * prices[symbol] for symbol in prices)
    target_shares = {
        symbol: total * targets[symbol] / BASIS_POINTS / price
        for symbol, price in prices.items()
    }
    trades = []

    def trade(symbol, side, shares, fill):
        nonlocal cash
        gross = fill * shares
        fee = money(gross * fee_bps / BASIS_POINTS)
        if side == 'sell':
            cash += gross - fee
            positions[symbol] -= shares
        else:
            cash -= gross + fee
            positions[symbol] += shares
        trades.append({'symbol': symbol, 'side': side, 'shares': shares, 'price': fill, 'fee': fee})

    if not buy_only:
        for symbol in sorted(prices):
            # Sell only whole shares of excess, so a fractional target can retain one share.
            upper_target = int(target_shares[symbol].to_integral_value(rounding=ROUND_CEILING))
            excess = positions[symbol] - upper_target
            if excess > 0:
                fill = money(prices[symbol] * (1 - slippage_bps / BASIS_POINTS))
                trade(symbol, 'sell', excess, fill)

    desired = {symbol: int(shares) for symbol, shares in target_shares.items()}

    def shortfall(symbol):
        return (desired[symbol] - positions[symbol]) * prices[symbol]

    for symbol in sorted(prices, key=lambda symbol: (-shortfall(symbol), symbol)):
        fill = money(prices[symbol] * (1 + slippage_bps / BASIS_POINTS))
        if desired[symbol] <= positions[symbol]:
            continue
        low, high = 0, min(desired[symbol] - positions[symbol], int(cash / fill))
        while low < high:
            shares = (low + high + 1) // 2
            gross = shares * fill
            if gross + money(gross * fee_bps / BASIS_POINTS) <= cash:
                low = shares
            else:
                high = shares - 1
        if low:
            trade(symbol, 'buy', low, fill)
    return positions, cash, trades


def allocation_weights(positions, cash, prices):
    values = {symbol: positions[symbol] * price for symbol, price in prices.items()}
    total = cash + sum(values.values())
    return {symbol: value * 100 / total if total else ZERO for symbol, value in values.items()}


def simulate(history, settings):
    """A close signal creates an order for the next open."""
    symbols = sorted(settings.target_bps)
    first_symbol = symbols[0]
    dates = sorted(history[first_symbol])
    start = bisect_left(dates, settings.start_date)
    sessions = [day for day in dates[start:] if settings.end_date is None or day <= settings.end_date]
    if not sessions:
        raise ValueError('No trading sessions in the requested date range.')
    expected_sessions = set(sessions)
    for symbol in symbols[1:]:
        requested = {day for day in history[symbol] if day >= settings.start_date
                     and (settings.end_date is None or day <= settings.end_date)}
        if requested != expected_sessions:
            raise ValueError(f'Trading sessions for {symbol} and {first_symbol} do not match.')

    cash = settings.initial_cash
    positions = dict.fromkeys(symbols, 0)
    curve, trades = [], []
    prices_for_average = deque()
    running_sum = ZERO
    targets = settings.target_bps
    pending = (None, targets) if settings.strategy != 'moving_average' else None
    peak_value = cash
    worst_drawdown = ZERO

    for index, session in enumerate(sessions):
        bars = {symbol: history[symbol][session] for symbol in symbols}
        for symbol, bar in bars.items():
            cash += positions[symbol] * bar.dividend
            shares = positions[symbol] * bar.split
            if shares != int(shares):
                raise ValueError(f'Corporate action creates fractional shares for {symbol} on {session}.')
            if shares > 10**12:
                raise ValueError(f'Share count exceeds the simulation limit for {symbol} on {session}.')
            positions[symbol] = int(shares)

        if pending is not None:
            signal_date, order_targets = pending
            prices = {symbol: bar.open for symbol, bar in bars.items()}
            positions, cash, fills = allocate(positions, cash, prices, order_targets,
                                              settings.fee_bps, settings.slippage_bps)
            trades.extend(dict(fill, date=session, signal_date=signal_date) for fill in fills)
            pending = None

        prices = {symbol: bar.close for symbol, bar in bars.items()}
        value = cash + sum(positions[symbol] * price for symbol, price in prices.items())
        peak_value = max(peak_value, value)
        worst_drawdown = max(worst_drawdown, (peak_value - value) / peak_value)
        curve.append({'date': session, 'value': value})

        if settings.strategy == 'quarterly' and index + 1 < len(sessions):
            following = sessions[index + 1]
            if (following.year, (following.month - 1) // 3) != (session.year, (session.month - 1) // 3):
                pending = (session, targets)
        elif settings.strategy == 'drift':
            if any(abs(positions[symbol] * price / value * BASIS_POINTS - targets[symbol])
                   >= settings.drift_bps for symbol, price in prices.items()):
                pending = (session, targets)
        elif settings.strategy == 'moving_average':
            close = prices[first_symbol]
            if bars[first_symbol].split != 1:
                prices_for_average.clear()
                running_sum = ZERO
            prices_for_average.append(close)
            running_sum += close
            if len(prices_for_average) > settings.lookback:
                running_sum -= prices_for_average.popleft()
            if len(prices_for_average) == settings.lookback:
                invested = positions[first_symbol] > 0
                if close * settings.lookback > running_sum and not invested:
                    pending = (session, targets)
                elif close * settings.lookback < running_sum and invested:
                    pending = (session, {first_symbol: 0})

    return {
        'start_session': sessions[0], 'as_of': sessions[-1], 'ending_value': curve[-1]['value'],
        'high': max(curve, key=lambda point: point['value']),
        'low': min(curve, key=lambda point: point['value']),
        'max_drawdown_pct': money(worst_drawdown * 100),
        'return_pct': money((curve[-1]['value'] / settings.initial_cash - 1) * 100),
        'cash': cash, 'positions': positions, 'curve': curve, 'trades': trades,
    }


def snapshot_id(csv_text):
    return hashlib.sha256(csv_text.encode('utf-8')).hexdigest()
