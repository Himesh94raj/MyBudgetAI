
from playwright.sync_api import sync_playwright, expect
import json, os, re, uuid

URL='http://127.0.0.1:8123'
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('BUDGET_CHROMIUM') or None)
    page = browser.new_page(viewport={'width':390,'height':844}, accept_downloads=True)
    errors=[]
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL)
    expect(page.get_by_role('heading',name='Overview')).to_be_visible()
    page.get_by_role('button',name='Try sample data').click()
    expect(page.get_by_text('Sample data',exact=True)).to_be_visible()
    expect(page.get_by_text('Swiggy dinner',exact=True)).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth === window.innerWidth')
    page.get_by_role('button',name='Exit sample').click()
    page.get_by_role('button',name='Settings').click()
    page.get_by_role('button',name='Create an account').click()
    email='browser-'+uuid.uuid4().hex+'@example.test'
    pw='synthetic browser test pass'
    page.get_by_label('Email').fill(email)
    page.get_by_label('Password',exact=True).fill(pw)
    page.get_by_role('button',name='Create account',exact=True).click()
    expect(page.get_by_text(email,exact=True)).to_be_visible()
    page.get_by_role('button',name='Transactions').click()
    page.get_by_label('Transaction text').fill('Spent ₹450 on Swiggy')
    page.get_by_role('button',name='Draft').click()
    expect(page.get_by_label('Amount (₹)')).to_have_value('450')
    page.get_by_role('button',name='Save transaction').click()
    expect(page.get_by_text('Transaction saved.')).to_be_visible()
    page.get_by_role('button',name='Edit',exact=True).click()
    page.get_by_label('Amount (₹)').fill('455')
    page.get_by_role('button',name='Save edit').click()
    expect(page.get_by_text('Transaction updated.')).to_be_visible()
    date=page.locator('input[type=month]').input_value()+'-01'
    csv='date,description,amount,type,category\n'+date+',Metro,50,Expense,Transport\n'
    upload={'name':'sample.csv','mimeType':'text/csv','buffer':csv.encode()}
    page.get_by_label('Choose CSV').set_input_files(upload)
    page.get_by_role('button',name='Import selected').click()
    expect(page.get_by_text('Imported 1 transactions.')).to_be_visible()
    page.get_by_label('Choose CSV').set_input_files(upload)
    expect(page.locator('.preview').get_by_text(re.compile('Possible duplicate'))).to_be_visible()
    expect(page.get_by_role('button',name='Import selected')).to_be_disabled()
    page.get_by_role('button',name='Plan').click()
    page.get_by_label('Limit (₹)').fill('3000')
    page.get_by_role('button',name='Save limit').click()
    expect(page.get_by_text('Budget limit saved.')).to_be_visible()
    page.get_by_label('Bill name').fill('Internet')
    page.get_by_label('Amount (₹)').fill('1000')
    page.get_by_role('button',name='Add bill').click()
    expect(page.get_by_text('Bill added.')).to_be_visible()
    page.get_by_role('button',name='Overview').click()
    expect(page.get_by_text('Bills set aside')).to_be_visible()
    page.get_by_role('button',name='Explain with on-device AI').click()
    expect(page.get_by_text(re.compile('You spent ₹505'))).to_be_visible()
    page.get_by_role('button',name='Settings').click()
    with page.expect_download() as event:
        page.get_by_role('button',name='Export current records').click()
    exported=json.loads(event.value.path().read_text())
    assert len(exported['data']['entries'])==2
    assert exported['data']['bills'][0]['amount']==100000
    page.get_by_label('Choose JSON backup').set_input_files({'name':'broken.json','mimeType':'application/json','buffer':b'{}'})
    expect(page.get_by_role('alert')).to_contain_text('Not a supported')
    page.get_by_label('Choose JSON backup').set_input_files({'name':'valid.json','mimeType':'application/json','buffer':json.dumps(exported).encode()})
    expect(page.get_by_text('Backup validated. Nothing has changed yet.')).to_be_visible()
    page.once('dialog',lambda d:d.accept())
    page.get_by_role('button',name='Replace current records').click()
    expect(page.get_by_text('Backup restored.')).to_be_visible()
    second=browser.new_page()
    second.goto(URL)
    second.get_by_role('button',name='Settings').click()
    second.get_by_label('Email').fill(email)
    second.get_by_label('Password',exact=True).fill(pw)
    second.get_by_role('button',name='Sign in',exact=True).click()
    expect(second.get_by_text(email,exact=True)).to_be_visible()
    second.get_by_role('button',name='Transactions').click()
    expect(second.get_by_text('Metro',exact=True)).to_be_visible()
    assert not errors, errors
    print('Chromium browser workflow passed: sample, mobile width, register, draft, edit, CSV import & duplicate review, plans, fallback briefing, backup, independent session.')
