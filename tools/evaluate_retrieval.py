"""Fixed questions with expected rules, reported as hit@3."""

import argparse
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from retrieval import RuleSearch

CASES = [
    ('Why did the signal on Monday fill on Tuesday?', 'rules.execution'),
    ('Why is there residual cash after buying whole shares?', 'rules.rounding'),
    ('How do fees and slippage reduce the ending value?', 'rules.costs'),
    ('How is the maximum drawdown from a prior peak calculated?', 'rules.drawdown'),
    ('When does the moving average strategy enter and exit?', 'rules.strategies'),
    ('How does a stock split or dividend change my shares and cash?', 'rules.actions'),
    ('Does a snapshot hash establish that prices are financially correct?', 'rules.coverage'),
    ('Why does my start date precede the first recorded trading session?', 'rules.execution'),
]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--embeddings', action='store_true')
    arguments = parser.parse_args()
    root = Path(os.getenv('FUNDLABS_DATA_DIR', Path(__file__).resolve().parents[1] / '.local'))
    search = RuleSearch(root, use_embeddings=arguments.embeddings)
    output = []
    for question, expected in CASES:
        method, results = search.search(question)
        output.append({'question': question, 'expected': expected,
                       'retrieved': [result['id'] for result in results],
                       'hit': any(result['id'] == expected for result in results)})
    print(json.dumps({'retrieval': method, 'hits': sum(result['hit'] for result in output),
                      'questions': len(CASES), 'results': output}, indent=2))


if __name__ == '__main__':
    main()
