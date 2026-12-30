export function todayISO() {
  return new Date().toLocaleDateString('en-CA');
}

export function getEmploymentStatus(member) {
  const today = todayISO();
  if (member.x) {
    return member.x < today ? 'Exited' : 'Notice period';
  }
  if (member.j && member.j > today) {
    return 'Onboarding';
  }
  return 'Active';
}

export function getEmploymentStatusTone(status) {
  if (status === 'Active') return 'green';
  if (status === 'Onboarding') return 'blue';
  if (status === 'Notice period') return 'orange';
  return 'red';
}
