const Account = require("../database/model/account");

const mongoose = require('mongoose');



// const dataExist = async ( organizationId ) => {
//     const [accountExist] = await Promise.all([
//       Account.findOne({},{ organizationId:0 }).lean(),
//     ]);
//     return {accountExist};
//   };



//Add data
exports.addData = async (req, res) => {
  console.log("Add:", req.body);  
  try {
    console.log("Creating ...");
    const newSupplier = new Account(req.body);
    await newSupplier.save();
    console.log("Created :", newSupplier);
    res.status(201).json({ message: "Supplier created successfully.", supplier: newSupplier });
  } catch (error) {
    console.error("Error creating :", error);
    res.status(500).json({ message: "Internal server error.", error : error.message, stack: error.stack });
  }
};

