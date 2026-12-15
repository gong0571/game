# src/template.html 의 /*LOGIC*/ 자리에 src/logic.js 를 넣어 index.html 을 만들어요.
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
tpl = (root / 'src' / 'template.html').read_text(encoding='utf-8')
logic = (root / 'src' / 'logic.js').read_text(encoding='utf-8')
logic = logic[:logic.index('// LOGIC END')]
(root / 'index.html').write_text(tpl.replace('/*LOGIC*/', logic), encoding='utf-8')
print('index.html 완성')
