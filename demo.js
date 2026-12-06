const choice = document.querySelector('#contract');
if (choice) {
  const update = () => {
    const isPatch = choice.value === 'patch';
    document.querySelector('#request').textContent = JSON.stringify(isPatch ? [{op:'replace',path:'/nickname',value:null}] : {nickname:null}, null, 2);
    document.querySelector('#result').textContent = JSON.stringify(isPatch ? {nickname:null,active:true} : {active:true}, null, 2);
    document.querySelector('#verdict').textContent = isPatch ? 'Field retained with null. This matches the requested state.' : 'Field removed. This does not match the requested state.';
  };
  choice.addEventListener('change', update);
  update();
}

const loanCategory = document.querySelector('#loan-category');
if (loanCategory) {
  const loans = {all: [200, 240, 'All categories'], fiction: [100, 90, 'Fiction'], comics: [100, 150, 'Comics']};
  const updateLoans = () => {
    const [jan, feb, label] = loans[loanCategory.value];
    document.querySelector('#loan-jan').textContent = jan;
    document.querySelector('#loan-feb').textContent = feb;
    document.querySelector('#loan-jan-bar').style.width = `${jan / 250 * 100}%`;
    document.querySelector('#loan-feb-bar').style.width = `${feb / 250 * 100}%`;
    document.querySelector('.loan-bars').setAttribute('aria-label', `${label}: January ${jan} loans, February ${feb} loans.`);
    const change = Math.round((feb - jan) / jan * 100);
    document.querySelector('#loan-summary').textContent = `${label}: ${jan} → ${feb} loans. ${change < 0 ? 'Down' : 'Up'} ${Math.abs(change)}%.`;
  };
  loanCategory.addEventListener('change', updateLoans);
  updateLoans();
}
