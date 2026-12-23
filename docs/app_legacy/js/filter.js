let filter = document.getElementById("filter");
let projects = document.querySelectorAll(".project-item");
filter.addEventListener("change", filterLogic)

function filterLogic() {
  let filterValue = filter.value;
  if(filterValue === "all") {
    projects.forEach(elmnt => {
      elmnt.classList.add("block");
      elmnt.classList.remove("hide");
    });
  }
  else {
    let temporaryProjList = document.querySelectorAll(`.${filterValue}`);
    projects.forEach(elmnt => elmnt.classList.add("hide"));
    temporaryProjList.forEach(elmnt => {
      elmnt.classList.remove("hide")
      elmnt.classList.add("block")
    });
  }
}
